import {
  Button,
  DatePicker,
  Form,
  Host,
  HStack,
  Section,
  Text,
  TextField,
  Toggle,
  useNativeState,
} from '@expo/ui/swift-ui';
import {
  accessibilityAddTraits,
  accessibilityLabel,
  background,
  buttonStyle,
  font,
  foregroundStyle,
  frame,
  shapes,
} from '@expo/ui/swift-ui/modifiers';
import { router, Stack } from 'expo-router';
import React, { useState } from 'react';
import { Alert } from 'react-native';

import { addShowsToLineup, newId, removeLineup, saveLineup } from '~/data/actions.lineups';
import { useLineup } from '~/data/query.lineups';
import { DAY_LABELS, hasDay, toggleDay, type LineupSlot } from '~/db/lineupSlots';
import { useCustomTheme } from '~/utils/customColorTheme';

type Props = {
  // Missing for a new Lineup
  lineupId?: string;
  // Put this show in the new Lineup
  showId?: string;
};

const toDate = (minute: number) => new Date(2026, 0, 1, 0, minute);
const toMinute = (date: Date) => date.getHours() * 60 + date.getMinutes();

//~ Today, for two hours from the start of this hour
const defaultSlot = (): LineupSlot => {
  const now = new Date();
  const startMinute = now.getHours() * 60;
  return {
    id: newId(),
    days: toggleDay(0, now.getDay()),
    startMinute,
    endMinute: (startMinute + 120) % (24 * 60),
  };
};

const LineupEditor = ({ lineupId, showId }: Props) => {
  const { colors, dark } = useCustomTheme();
  const lineup = useLineup(lineupId);
  const [id] = useState(() => lineupId ?? newId());
  const nativeName = useNativeState(lineup?.name ?? '');
  const [showOnHome, setShowOnHome] = useState(lineup?.showOnHome ?? true);
  const [slots, setSlots] = useState<LineupSlot[]>(lineup?.slots ?? []);

  const updateSlot = (slotId: string, change: Partial<LineupSlot>) =>
    setSlots((current) =>
      current.map((slot) => (slot.id === slotId ? { ...slot, ...change } : slot))
    );

  const handleSave = () => {
    // Read the field itself: onTextChange reaches React late, so a quick Save would miss letters
    const name = nativeName.get();
    if (!name.trim()) {
      Alert.alert('Name Your Lineup', 'A Lineup needs a name before it can be saved.');
      return;
    }
    if (slots.some((slot) => slot.days === 0)) {
      Alert.alert('Pick a Day', 'Each Prime Time needs at least one day.');
      return;
    }
    saveLineup({ id, name, showOnHome, slots });
    if (lineupId) return router.back();
    if (showId) {
      addShowsToLineup(id, [showId]);
      return router.back();
    }
    // A new Lineup is empty, so go straight to choosing its shows
    router.replace({ pathname: '/lineupaddshows', params: { lineupId: id } });
  };

  const handleDelete = () =>
    Alert.alert(`Delete ${lineup?.name}?`, 'The shows in it stay in your Library.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          router.back();
          removeLineup(id);
        },
      },
    ]);

  return (
    <>
      <Stack.Screen options={{ title: lineupId ? 'Edit Lineup' : 'New Lineup' }} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button
          icon="xmark"
          accessibilityLabel="Cancel"
          onPress={() => router.back()}
        />
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon="checkmark"
          variant="prominent"
          tintColor={colors.buttonDarker}
          accessibilityLabel="Save"
          onPress={handleSave}
        />
      </Stack.Toolbar>
      <Host
        style={{ flex: 1 }}
        useViewportSizeMeasurement
        colorScheme={dark ? 'dark' : 'light'}
        seedColor={colors.buttonDarker}>
        <Form>
          <Section title="Name">
            <TextField
              text={nativeName}
              placeholder="Lunch Break, Family Night…"
              autoFocus={!lineupId}
            />
          </Section>
          <Section>
            <Toggle label="Show on Home" isOn={showOnHome} onIsOnChange={setShowOnHome} />
            {lineupId ? (
              <Button
                label={`Choose Shows (${lineup?.showCount ?? 0})`}
                systemImage="checklist"
                onPress={() => router.push({ pathname: '/lineupaddshows', params: { lineupId } })}
              />
            ) : null}
          </Section>
          {slots.map((slot) => (
            <Section key={slot.id} title="Prime Time">
              <HStack spacing={6}>
                {DAY_LABELS.map((label, day) => {
                  const isOn = hasDay(slot.days, day);
                  return (
                    <Button
                      key={label}
                      // Plain, or a tap anywhere in the row would press all seven
                      modifiers={[
                        buttonStyle('plain'),
                        accessibilityLabel(label),
                        ...(isOn ? [accessibilityAddTraits(['isSelected'])] : []),
                      ]}
                      onPress={() => updateSlot(slot.id, { days: toggleDay(slot.days, day) })}>
                      <Text
                        modifiers={[
                          font({ size: 15, weight: 'semibold' }),
                          frame({ width: 38, height: 38 }),
                          foregroundStyle(isOn ? '#ffffff' : colors.text),
                          background(
                            isOn ? colors.buttonDarker : `${colors.text}1A`,
                            shapes.circle()
                          ),
                        ]}>
                        {label[0]}
                      </Text>
                    </Button>
                  );
                })}
              </HStack>
              <DatePicker
                title="From"
                selection={toDate(slot.startMinute)}
                displayedComponents={['hourAndMinute']}
                onDateChange={(date) => updateSlot(slot.id, { startMinute: toMinute(date) })}
              />
              <DatePicker
                title={slot.endMinute <= slot.startMinute ? 'Until (next day)' : 'Until'}
                selection={toDate(slot.endMinute)}
                displayedComponents={['hourAndMinute']}
                onDateChange={(date) => updateSlot(slot.id, { endMinute: toMinute(date) })}
              />
              <Button
                label="Remove"
                role="destructive"
                onPress={() =>
                  setSlots((current) => current.filter((other) => other.id !== slot.id))
                }
              />
            </Section>
          ))}
          <Section
            footer={
              <Text>
                During Prime Time this Lineup moves to the top of Home, then goes back to its usual
                place.
              </Text>
            }>
            <Button
              label="Add Prime Time"
              systemImage="clock"
              onPress={() => setSlots((current) => [...current, defaultSlot()])}
            />
          </Section>
          {lineupId ? (
            <Section>
              <Button label="Delete Lineup" role="destructive" onPress={handleDelete} />
            </Section>
          ) : null}
        </Form>
      </Host>
    </>
  );
};

export default LineupEditor;
