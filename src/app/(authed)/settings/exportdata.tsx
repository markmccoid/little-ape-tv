import dayjs from 'dayjs';
import Checkbox from 'expo-checkbox';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import React, { useState } from 'react';
import { View, Text, Pressable, Alert, ScrollView } from 'react-native';

import {
  BACKUP_SECTIONS,
  SECTION_INFO,
  backupFileName,
  backupSummary,
  createBackup,
  normalizeSections,
  parseBackupFile,
  restoreBackup,
  type BackupFile,
  type BackupSection,
} from '~/data/backup';
import { useCustomTheme } from '~/utils/customColorTheme';
import { saveJSONToFiles } from '~/utils/utils';

//~ Toggling a section keeps the dependencies right: Watched Data needs TV Shows
const toggleSection = (
  current: BackupSection[],
  section: BackupSection,
  on: boolean
): BackupSection[] => {
  const next = new Set(current);
  if (on) {
    next.add(section);
    const required = SECTION_INFO[section].requires;
    if (required) next.add(required);
  } else {
    next.delete(section);
  }
  return normalizeSections(next);
};

type SectionListProps = {
  available: readonly BackupSection[];
  selected: BackupSection[];
  onChange: (selected: BackupSection[]) => void;
  summary?: Partial<Record<BackupSection, string>>;
};
const SectionList = ({ available, selected, onChange, summary }: SectionListProps) => {
  const { colors } = useCustomTheme();
  return (
    <View className="my-2 gap-1">
      {available.map((section) => {
        const info = SECTION_INFO[section];
        const checked = selected.includes(section);
        return (
          <Pressable
            key={section}
            onPress={() => onChange(toggleSection(selected, section, !checked))}
            className="flex-row items-center py-1">
            <Checkbox
              style={{ marginRight: 10 }}
              color={checked ? colors.buttonDarker : undefined}
              value={checked}
              onValueChange={(on) => onChange(toggleSection(selected, section, on))}
            />
            <View className="flex-1">
              <Text className="text-lg font-semibold text-primary">
                {info.title}
                {summary?.[section] ? (
                  <Text className="text-base font-normal"> ({summary[section]})</Text>
                ) : null}
              </Text>
              <Text className="text-sm text-primary">
                {info.description}
                {info.requires ? ` Needs ${SECTION_INFO[info.requires].title}.` : ''}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
};

//~ What an import will replace, for the confirmation
const describeImport = (sections: BackupSection[]) => {
  const lines: string[] = [];
  if (sections.includes('shows')) {
    lines.push(
      sections.includes('episodes')
        ? 'ALL your TV shows and watched data are replaced.'
        : 'ALL your TV shows are replaced. Imported shows have no watched data.'
    );
    if (!sections.includes('tags')) lines.push('Imported shows will have no tags.');
  }
  if (sections.includes('tags')) lines.push('Your tag list is replaced.');
  if (sections.includes('lineups')) lines.push('ALL your Lineups are replaced.');
  if (sections.includes('settings')) lines.push('Your settings are replaced.');
  if (sections.includes('savedFilters')) lines.push('Your saved filters are replaced.');
  return lines.join('\n');
};

type PendingImport = { backup: BackupFile; fileName: string; selected: BackupSection[] };

const ExportData = () => {
  const [exportSections, setExportSections] = useState<BackupSection[]>([...BACKUP_SECTIONS]);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [busy, setBusy] = useState(false);

  const handleExport = async () => {
    try {
      await saveJSONToFiles(createBackup(exportSections), backupFileName(exportSections));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert('Error', `Failed to export: ${message}`);
    }
  };

  //# Pick the file, then let the user choose which of its sections to import
  const pickImportFile = async () => {
    try {
      const pickerResult = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });
      if (pickerResult.canceled) return;
      const asset = pickerResult.assets[0];
      const fileContent = await new File(asset.uri).text();
      const backup = parseBackupFile(JSON.parse(fileContent));
      setPending({ backup, fileName: asset.name, selected: backup.sections });
    } catch (error) {
      console.error('Error reading backup file:', error);
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert('Error', `Could not read the backup file: ${message}`);
    }
  };

  const runImport = async () => {
    if (!pending || pending.selected.length === 0) return;
    const confirmed = await new Promise<boolean>((resolve) =>
      Alert.alert('Replace Data?', describeImport(pending.selected), [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Import', style: 'destructive', onPress: () => resolve(true) },
      ])
    );
    if (!confirmed) return;

    setBusy(true);
    try {
      const result = await restoreBackup(pending.backup, pending.selected);
      const parts = [
        result.sections.includes('shows') && `${result.shows} shows`,
        result.sections.includes('episodes') && `${result.episodeStates} episodes`,
        result.sections.includes('tags') && `${result.tags} tags`,
        result.sections.includes('lineups') && `${result.lineups} lineups`,
        result.sections.includes('settings') && 'settings',
        result.sections.includes('savedFilters') && 'saved filters',
      ].filter(Boolean);
      setPending(null);
      Alert.alert('Import Complete', `Imported ${parts.join(', ')}.`);
    } catch (error) {
      console.error('Error importing backup:', error);
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert('Error', `Import failed, nothing was changed: ${message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerClassName="gap-2 p-4">
      <View className="mx-2 mb-1 rounded-lg border-hairline px-2 py-1 ">
        <Text className="text-2xl font-bold text-primary">Export Data</Text>
        <Text className="text-lg text-primary">
          Choose what to export. The file can be imported on another device; save it to Files to
          find it again.
        </Text>
        <SectionList
          available={BACKUP_SECTIONS}
          selected={exportSections}
          onChange={setExportSections}
        />
        <Pressable
          onPress={handleExport}
          disabled={exportSections.length === 0}
          className={`mb-1 rounded-md p-4 ${exportSections.length ? 'bg-blue-500' : 'bg-gray-400'}`}
          android_ripple={{ color: '#fff' }}>
          <Text className="text-lg font-semibold text-white">Export Data</Text>
        </Pressable>
      </View>

      <View className="mx-2 mb-1 rounded-lg border-hairline px-2 py-1 ">
        <Text className="text-2xl font-bold text-primary">Import Data</Text>
        {!pending ? (
          <>
            <Text className="text-lg text-primary">
              Select a backup file. You can then choose which parts of it to import. Anything you
              don&apos;t import is left as it is.
            </Text>
            <Pressable
              onPress={pickImportFile}
              className="mb-1 mt-2 rounded-md bg-green-500 p-4"
              android_ripple={{ color: '#fff' }}>
              <Text className="text-lg font-semibold text-white">Choose Backup File</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text className="text-lg text-primary" numberOfLines={2}>
              {pending.fileName}
            </Text>
            {pending.backup.exportedAt ? (
              <Text className="text-sm text-primary">
                Exported {dayjs(pending.backup.exportedAt).format('MMM D, YYYY h:mm a')}
              </Text>
            ) : null}
            <SectionList
              available={pending.backup.sections}
              selected={pending.selected}
              summary={backupSummary(pending.backup)}
              onChange={(selected) => setPending({ ...pending, selected })}
            />
            <View className="mb-1 flex-row gap-2">
              <Pressable
                onPress={() => setPending(null)}
                disabled={busy}
                className="flex-1 rounded-md bg-gray-500 p-4"
                android_ripple={{ color: '#fff' }}>
                <Text className="text-center text-lg font-semibold text-white">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={runImport}
                disabled={busy || pending.selected.length === 0}
                className={`flex-1 rounded-md p-4 ${
                  busy || pending.selected.length === 0 ? 'bg-gray-400' : 'bg-green-500'
                }`}
                android_ripple={{ color: '#fff' }}>
                <Text className="text-center text-lg font-semibold text-white">
                  {busy ? 'Importing…' : 'Import Selected'}
                </Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
};

export default ExportData;
