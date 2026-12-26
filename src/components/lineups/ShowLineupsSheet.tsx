import { Button, Form, Host, Section, Toggle } from '@expo/ui/swift-ui';
import { router, Stack } from 'expo-router';
import React from 'react';

import { addShowsToLineup, removeShowFromLineup } from '~/data/actions.lineups';
import { useLineups, useShowLineupIds } from '~/data/query.lineups';
import { useSavedShow } from '~/data/query.savedShows';
import { useCustomTheme } from '~/utils/customColorTheme';

//~ Which Lineups one show is in
const ShowLineupsSheet = ({ showId }: { showId: string }) => {
  const { colors, dark } = useCustomTheme();
  const show = useSavedShow(showId);
  const lineups = useLineups();
  const lineupIds = useShowLineupIds(showId);

  return (
    <>
      <Stack.Screen options={{ title: show ? `Add ${show.name} to Lineups` : 'Lineups' }} />
      <Host
        style={{ flex: 1 }}
        useViewportSizeMeasurement
        colorScheme={dark ? 'dark' : 'light'}
        seedColor={colors.buttonDarker}>
        <Form>
          {lineups.length > 0 && (
            <Section>
              {lineups.map((lineup) => (
                <Toggle
                  key={lineup.id}
                  label={lineup.name}
                  isOn={lineupIds.includes(lineup.id)}
                  onIsOnChange={(isOn) =>
                    isOn
                      ? addShowsToLineup(lineup.id, [showId])
                      : removeShowFromLineup(lineup.id, showId)
                  }
                />
              ))}
            </Section>
          )}
          <Section>
            <Button
              label="New Lineup"
              systemImage="plus"
              onPress={() => router.push({ pathname: '/lineupeditor', params: { showId } })}
            />
          </Section>
        </Form>
      </Host>
    </>
  );
};

export default ShowLineupsSheet;
