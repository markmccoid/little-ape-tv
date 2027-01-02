import { Button, Form, Host, Section, Text, Toggle } from '@expo/ui/swift-ui';
import { router, Stack } from 'expo-router';
import React from 'react';

import { addShowsToLineup, removeShowFromLineup } from '~/data/actions.lineups';
import { useLineups, useShowLineupIds } from '~/data/query.lineups';
import { useSavedShow } from '~/data/query.savedShows';
import { useCustomTheme } from '~/utils/customColorTheme';

// Longest show name that fits in the sheet's one-line title
const MAX_TITLE_NAME_LENGTH = 20;

//~ Which Lineups one show is in.  The show is named in the title, or in full on
//~ its own row when the name is too long for that.
const ShowLineupsSheet = ({ showId }: { showId: string }) => {
  const { colors, dark } = useCustomTheme();
  const show = useSavedShow(showId);
  const lineups = useLineups();
  const lineupIds = useShowLineupIds(showId);
  const isLongName = !!show && show.name.length > MAX_TITLE_NAME_LENGTH;
  const title = !show ? 'Lineups' : isLongName ? 'Add to Lineups' : `Add ${show.name} to Lineups`;

  return (
    <>
      <Stack.Screen options={{ title }} />
      <Host
        style={{ flex: 1 }}
        useViewportSizeMeasurement
        colorScheme={dark ? 'dark' : 'light'}
        seedColor={colors.buttonDarker}>
        <Form>
          {isLongName && (
            <Section>
              <Text>{show.name}</Text>
            </Section>
          )}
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
