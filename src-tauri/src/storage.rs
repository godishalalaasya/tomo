//! Atomic file storage for every persisted Tomo value.
//!
//! Values live in the app data directory under `storage/`, one file per value:
//!
//!   storage/tomo.tasks.v2.json       current value
//!   storage/tomo.tasks.v2.json.bak   previous good value
//!
//! Writes go to a uniquely named temporary file, are flushed to disk, and are
//! then renamed over the destination, so a crash cannot leave a half-written
//! value behind. Before a primary is replaced, its previous valid JSON is
//! rotated into the backup slot. The rules mirror `src/lib/storage.ts`:
//! legacy values without an envelope are accepted, and data written by a newer
//! schema is never overwritten.

use std::collections::BTreeMap;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

use tauri::{AppHandle, Manager};

const APP_KEY_PREFIX: &str = "tomo.";
const TEMP_PREFIX: &str = ".tomo.";
const PRIMARY_SUFFIX: &str = ".json";
const BACKUP_SUFFIX: &str = ".json.bak";
const SCHEMA_FIELD: &str = "tomoSchema";
const STORAGE_SCHEMA_VERSION: u64 = 1;
const MIGRATION_MARKER: &str = "legacy-localstorage-migrated";

static TEMP_COUNTER: AtomicU64 = AtomicU64::new(0);

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LoadedSlot {
    key: String,
    primary: Option<String>,
    backup: Option<String>,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageSnapshot {
    entries: Vec<LoadedSlot>,
    legacy_migration_done: bool,
}

#[derive(serde::Deserialize)]
pub struct ImportEntry {
    key: String,
    value: String,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportReport {
    ok: bool,
    written: usize,
    failed_key: Option<String>,
    rolled_back: bool,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ClearReport {
    removed: usize,
    remaining: usize,
}

fn storage_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map(|dir| dir.join("storage"))
        .map_err(|error| format!("Tomo could not locate its app data folder. ({error})"))
}

fn validate_key(key: &str) -> Result<(), String> {
    let valid = key.starts_with(APP_KEY_PREFIX)
        && key.len() <= 96
        && !key.contains("..")
        && key.chars().all(|character| {
            character.is_ascii_alphanumeric() || matches!(character, '.' | '-' | '_')
        });
    if valid {
        Ok(())
    } else {
        Err("Tomo refused an invalid storage key.".to_string())
    }
}

fn slot_path(dir: &Path, key: &str, backup: bool) -> PathBuf {
    dir.join(format!(
        "{key}{}",
        if backup {
            BACKUP_SUFFIX
        } else {
            PRIMARY_SUFFIX
        }
    ))
}

fn key_from_file_name(name: &str) -> Option<(String, bool)> {
    if let Some(key) = name.strip_suffix(BACKUP_SUFFIX) {
        if validate_key(key).is_ok() {
            return Some((key.to_string(), true));
        }
    }
    if let Some(key) = name.strip_suffix(PRIMARY_SUFFIX) {
        if validate_key(key).is_ok() {
            return Some((key.to_string(), false));
        }
    }
    None
}

fn atomic_write(path: &Path, data: &[u8]) -> Result<(), String> {
    let parent = path
        .parent()
        .ok_or_else(|| "Tomo refused an invalid storage path.".to_string())?;
    fs::create_dir_all(parent)
        .map_err(|error| format!("Tomo could not create its local data folder. ({error})"))?;

    let file_name = path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("value");
    let temp = parent.join(format!(
        ".{file_name}.{}.{}.tmp",
        std::process::id(),
        TEMP_COUNTER.fetch_add(1, Ordering::Relaxed)
    ));

    let write_result = (|| -> std::io::Result<()> {
        let mut file = fs::OpenOptions::new()
            .create(true)
            .write(true)
            .truncate(true)
            .open(&temp)?;
        file.write_all(data)?;
        file.sync_all()?;
        Ok(())
    })();

    if let Err(error) = write_result {
        let _ = fs::remove_file(&temp);
        return Err(format!("Tomo could not write local data. ({error})"));
    }

    if let Err(error) = fs::rename(&temp, path) {
        let _ = fs::remove_file(&temp);
        return Err(format!("Tomo could not replace local data. ({error})"));
    }
    Ok(())
}

fn read_slot(path: &Path) -> Option<String> {
    fs::read_to_string(path).ok()
}

fn is_temp_file_name(name: &str) -> bool {
    name.starts_with(TEMP_PREFIX) && name.ends_with(".tmp")
}

fn stored_schema(raw: &str) -> Option<u64> {
    let value: serde_json::Value = serde_json::from_str(raw).ok()?;
    value.get(SCHEMA_FIELD)?.as_u64()
}

fn ensure_not_newer(raw: &str) -> Result<(), String> {
    if stored_schema(raw).is_some_and(|schema| schema > STORAGE_SCHEMA_VERSION) {
        Err("Tomo will not overwrite local data saved by a newer version.".to_string())
    } else {
        Ok(())
    }
}

fn write_primary(dir: &Path, key: &str, value: &str) -> Result<(), String> {
    validate_key(key)?;
    let primary = slot_path(dir, key, false);
    let backup = slot_path(dir, key, true);

    // A newer backup can survive on its own after a failed future downgrade.
    // Treat it as a stop sign even when the primary is missing or older.
    if let Some(previous) = read_slot(&backup) {
        ensure_not_newer(&previous)?;
    }

    if let Some(previous) = read_slot(&primary) {
        ensure_not_newer(&previous)?;
        // Never replace a good backup with corrupt primary data.
        if serde_json::from_str::<serde_json::Value>(&previous).is_ok() {
            atomic_write(&backup, previous.as_bytes())?;
        }
    }

    atomic_write(&primary, value.as_bytes())
}

fn write_backup(dir: &Path, key: &str, value: &str) -> Result<(), String> {
    validate_key(key)?;
    let backup = slot_path(dir, key, true);

    if let Some(previous) = read_slot(&backup) {
        ensure_not_newer(&previous)?;
    }

    atomic_write(&backup, value.as_bytes())
}

fn remove_slot(dir: &Path, key: &str, backup: bool) -> Result<(), String> {
    validate_key(key)?;
    match fs::remove_file(slot_path(dir, key, backup)) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(format!("Tomo could not remove local data. ({error})")),
    }
}

fn load_storage(dir: &Path) -> Result<(Vec<LoadedSlot>, bool), String> {
    let mut slots: BTreeMap<String, LoadedSlot> = BTreeMap::new();

    match fs::read_dir(dir) {
        Ok(entries) => {
            for entry in entries {
                let entry =
                    entry.map_err(|error| format!("Tomo could not list local data. ({error})"))?;
                let file_type = entry
                    .file_type()
                    .map_err(|error| format!("Tomo could not read local data. ({error})"))?;
                if !file_type.is_file() {
                    continue;
                }
                let name = entry.file_name();
                let Some((key, backup)) = key_from_file_name(&name.to_string_lossy()) else {
                    continue;
                };
                let raw = read_slot(&entry.path());
                let slot = slots.entry(key.clone()).or_insert_with(|| LoadedSlot {
                    key,
                    primary: None,
                    backup: None,
                });
                if backup {
                    slot.backup = raw;
                } else {
                    slot.primary = raw;
                }
            }
        }
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
        Err(error) => {
            return Err(format!(
                "Tomo could not open its local data folder. ({error})"
            ));
        }
    }

    Ok((
        slots.into_values().collect(),
        dir.join(MIGRATION_MARKER).exists(),
    ))
}

fn clear_storage(dir: &Path) -> Result<ClearReport, String> {
    let mut removed = 0usize;

    match fs::read_dir(dir) {
        Ok(entries) => {
            for entry in entries {
                let entry =
                    entry.map_err(|error| format!("Tomo could not list local data. ({error})"))?;
                if !entry
                    .file_type()
                    .map(|file_type| file_type.is_file())
                    .unwrap_or(false)
                {
                    continue;
                }
                let name = entry.file_name().to_string_lossy().into_owned();
                if key_from_file_name(&name).is_none() && !is_temp_file_name(&name) {
                    continue;
                }
                match fs::remove_file(entry.path()) {
                    Ok(()) => removed += 1,
                    Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
                    Err(_) => {
                        // Keep going so one locked file cannot stop the rest of
                        // the clear. The recount below reports what remains.
                    }
                }
            }
        }
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            return Ok(ClearReport {
                removed: 0,
                remaining: 0,
            });
        }
        Err(error) => {
            return Err(format!(
                "Tomo could not open its local data folder. ({error})"
            ));
        }
    }

    let mut remaining = 0usize;
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            if key_from_file_name(&name).is_some() || is_temp_file_name(&name) {
                remaining += 1;
            }
        }
    }

    Ok(ClearReport { removed, remaining })
}

fn restore_slot(dir: &Path, key: &str, backup: bool, raw: Option<&[u8]>) -> bool {
    let path = slot_path(dir, key, backup);
    match raw {
        Some(data) => atomic_write(&path, data).is_ok(),
        None => match fs::remove_file(&path) {
            Ok(()) => true,
            Err(error) => error.kind() == std::io::ErrorKind::NotFound,
        },
    }
}

fn import_storage(dir: &Path, entries: &[ImportEntry]) -> Result<ImportReport, String> {
    for entry in entries {
        validate_key(&entry.key)?;
        if serde_json::from_str::<serde_json::Value>(&entry.value).is_err() {
            return Ok(ImportReport {
                ok: false,
                written: 0,
                failed_key: Some(entry.key.clone()),
                rolled_back: false,
            });
        }
        ensure_not_newer(&entry.value)?;
    }

    // Snapshot both slots before the first write so a failed import can put the
    // exact previous bytes back, including a missing backup slot.
    let mut snapshot: Vec<(String, Option<Vec<u8>>, Option<Vec<u8>>)> =
        Vec::with_capacity(entries.len());
    for entry in entries {
        snapshot.push((
            entry.key.clone(),
            fs::read(slot_path(dir, &entry.key, false)).ok(),
            fs::read(slot_path(dir, &entry.key, true)).ok(),
        ));
    }

    for (index, entry) in entries.iter().enumerate() {
        if let Err(_error) = write_primary(dir, &entry.key, &entry.value) {
            let mut rolled_back = true;
            for (key, primary, backup) in &snapshot {
                rolled_back &= restore_slot(dir, key, false, primary.as_deref());
                rolled_back &= restore_slot(dir, key, true, backup.as_deref());
            }
            return Ok(ImportReport {
                ok: false,
                written: index,
                failed_key: Some(entry.key.clone()),
                rolled_back,
            });
        }
    }

    Ok(ImportReport {
        ok: true,
        written: entries.len(),
        failed_key: None,
        rolled_back: false,
    })
}

// These commands are async so file I/O runs off the UI thread. The files are
// small, but a series of atomic writes should never stall a window drag or a
// keystroke in a notes field.
#[tauri::command]
pub async fn storage_load(app: AppHandle) -> Result<StorageSnapshot, String> {
    let dir = storage_dir(&app)?;
    let (entries, legacy_migration_done) = load_storage(&dir)?;
    Ok(StorageSnapshot {
        entries,
        legacy_migration_done,
    })
}

#[tauri::command]
pub async fn storage_write(app: AppHandle, key: String, value: String) -> Result<(), String> {
    write_primary(&storage_dir(&app)?, &key, &value)
}

#[tauri::command]
pub async fn storage_write_backup(
    app: AppHandle,
    key: String,
    value: String,
) -> Result<(), String> {
    write_backup(&storage_dir(&app)?, &key, &value)
}

#[tauri::command]
pub async fn storage_remove(app: AppHandle, key: String, backup: bool) -> Result<(), String> {
    remove_slot(&storage_dir(&app)?, &key, backup)
}

#[tauri::command]
pub async fn storage_clear(app: AppHandle) -> Result<ClearReport, String> {
    clear_storage(&storage_dir(&app)?)
}

#[tauri::command]
pub async fn storage_mark_legacy_migrated(app: AppHandle) -> Result<(), String> {
    let dir = storage_dir(&app)?;
    atomic_write(&dir.join(MIGRATION_MARKER), b"1")
}

#[tauri::command]
pub async fn storage_import(
    app: AppHandle,
    entries: Vec<ImportEntry>,
) -> Result<ImportReport, String> {
    import_storage(&storage_dir(&app)?, &entries)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "tomo-storage-test-{name}-{}-{}",
            std::process::id(),
            TEMP_COUNTER.fetch_add(1, Ordering::Relaxed)
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).expect("create temp dir");
        dir
    }

    fn cleanup(dir: &Path) {
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn round_trip_and_backup_rotation() {
        let dir = temp_dir("round-trip");
        write_primary(&dir, "tomo.tasks.v2", r#"{"tomoSchema":1,"value":[1]}"#).unwrap();
        let (entries, done) = load_storage(&dir).unwrap();
        assert!(!done);
        assert_eq!(entries.len(), 1);
        assert_eq!(
            entries[0].primary.as_deref(),
            Some(r#"{"tomoSchema":1,"value":[1]}"#)
        );
        assert!(entries[0].backup.is_none());

        write_primary(&dir, "tomo.tasks.v2", r#"{"tomoSchema":1,"value":[2]}"#).unwrap();
        let (entries, _) = load_storage(&dir).unwrap();
        assert_eq!(
            entries[0].primary.as_deref(),
            Some(r#"{"tomoSchema":1,"value":[2]}"#)
        );
        assert_eq!(
            entries[0].backup.as_deref(),
            Some(r#"{"tomoSchema":1,"value":[1]}"#)
        );
        cleanup(&dir);
    }

    #[test]
    fn corrupt_primary_does_not_replace_a_good_backup() {
        let dir = temp_dir("corrupt-primary");
        write_primary(
            &dir,
            "tomo.path.v1",
            r#"{"tomoSchema":1,"value":{"subjects":[]}}"#,
        )
        .unwrap();
        write_primary(
            &dir,
            "tomo.path.v1",
            r#"{"tomoSchema":1,"value":{"subjects":["a"]}}"#,
        )
        .unwrap();
        fs::write(slot_path(&dir, "tomo.path.v1", false), "not json").unwrap();
        write_primary(
            &dir,
            "tomo.path.v1",
            r#"{"tomoSchema":1,"value":{"subjects":["b"]}}"#,
        )
        .unwrap();

        let (entries, _) = load_storage(&dir).unwrap();
        assert_eq!(
            entries[0].backup.as_deref(),
            Some(r#"{"tomoSchema":1,"value":{"subjects":[]}}"#)
        );
        cleanup(&dir);
    }

    #[test]
    fn newer_schema_is_not_overwritten() {
        let dir = temp_dir("newer-schema");
        let newer = r#"{"tomoSchema":2,"value":{"future":true}}"#;
        fs::write(slot_path(&dir, "tomo.path.v1", false), newer).unwrap();

        assert!(write_primary(&dir, "tomo.path.v1", r#"{"tomoSchema":1,"value":null}"#).is_err());
        assert_eq!(
            fs::read_to_string(slot_path(&dir, "tomo.path.v1", false)).unwrap(),
            newer
        );
        cleanup(&dir);
    }

    #[test]
    fn newer_backup_is_not_overwritten() {
        let dir = temp_dir("newer-backup");
        let newer = r#"{"tomoSchema":2,"value":{"future":true}}"#;
        fs::write(slot_path(&dir, "tomo.path.v1", true), newer).unwrap();

        assert!(write_backup(&dir, "tomo.path.v1", r#"{"tomoSchema":1,"value":null}"#).is_err());
        assert!(write_primary(&dir, "tomo.path.v1", r#"{"tomoSchema":1,"value":null}"#).is_err());
        assert_eq!(
            fs::read_to_string(slot_path(&dir, "tomo.path.v1", true)).unwrap(),
            newer
        );
        assert!(!slot_path(&dir, "tomo.path.v1", false).exists());
        cleanup(&dir);
    }

    #[test]
    fn invalid_keys_are_rejected() {
        let dir = temp_dir("invalid-keys");
        assert!(write_primary(&dir, "../escape", "1").is_err());
        assert!(write_primary(&dir, "other.tasks", "1").is_err());
        assert!(write_primary(&dir, "tomo.tasks..v2", "1").is_err());
        cleanup(&dir);
    }

    #[test]
    fn clear_removes_primary_backup_and_reports_counts() {
        let dir = temp_dir("clear");
        write_primary(&dir, "tomo.tasks.v2", r#"{"tomoSchema":1,"value":[]}"#).unwrap();
        write_primary(&dir, "tomo.tasks.v2", r#"{"tomoSchema":1,"value":[1]}"#).unwrap();
        write_primary(&dir, "tomo.settings.v2", r#"{"tomoSchema":1,"value":{}}"#).unwrap();
        fs::write(dir.join("unrelated.txt"), "keep me").unwrap();
        fs::write(
            dir.join(".tomo.tasks.v2.json.123.4.tmp"),
            "half-written value",
        )
        .unwrap();
        atomic_write(&dir.join(MIGRATION_MARKER), b"1").unwrap();

        let report = clear_storage(&dir).unwrap();
        assert_eq!(report.removed, 4);
        assert_eq!(report.remaining, 0);
        assert!(dir.join("unrelated.txt").exists());
        assert!(dir.join(MIGRATION_MARKER).exists());
        cleanup(&dir);
    }

    #[test]
    fn import_writes_valid_entries_and_rejects_bad_ones_before_writing() {
        let dir = temp_dir("import");
        let entries = vec![
            ImportEntry {
                key: "tomo.tasks.v2".to_string(),
                value: r#"{"tomoSchema":1,"value":[1,2]}"#.to_string(),
            },
            ImportEntry {
                key: "tomo.settings.v2".to_string(),
                value: r#"{"tomoSchema":1,"value":{"dailyGoal":30}}"#.to_string(),
            },
        ];
        let report = import_storage(&dir, &entries).unwrap();
        assert!(report.ok);
        assert_eq!(report.written, 2);

        let before = fs::read_to_string(slot_path(&dir, "tomo.tasks.v2", false)).unwrap();
        let bad = vec![
            ImportEntry {
                key: "tomo.tasks.v2".to_string(),
                value: r#"{"tomoSchema":1,"value":[9]}"#.to_string(),
            },
            ImportEntry {
                key: "tomo.settings.v2".to_string(),
                value: "not json".to_string(),
            },
        ];
        let report = import_storage(&dir, &bad).unwrap();
        assert!(!report.ok);
        assert!(!report.rolled_back);
        assert_eq!(
            fs::read_to_string(slot_path(&dir, "tomo.tasks.v2", false)).unwrap(),
            before
        );
        cleanup(&dir);
    }

    #[test]
    fn load_ignores_unrelated_files_and_reads_marker() {
        let dir = temp_dir("load");
        fs::write(dir.join("tomo.notes.json"), r#"{"tomoSchema":1,"value":1}"#).unwrap();
        fs::write(dir.join("window-state.json"), "{}").unwrap();
        fs::write(dir.join("unrelated.json"), "{}").unwrap();
        atomic_write(&dir.join(MIGRATION_MARKER), b"1").unwrap();

        let (entries, done) = load_storage(&dir).unwrap();
        assert!(done);
        assert_eq!(entries.len(), 1);
        assert_eq!(entries[0].key, "tomo.notes");
        cleanup(&dir);
    }
}
