import { View, Text, Pressable } from 'react-native';
import React from 'react';
import { CastType, CrewType } from '@markmccoid/tmdb_api';
import CastItem from './CastItem';
import { Link } from 'expo-router';

type Props = {
  showId: string;
  cast: { cast: CastType[]; crew: CrewType[] };
};
const CastContainer = ({ showId, cast }: Props) => {
  if (!cast) return;

  return (
    <View className="mx-[3] mb-4 flex-row flex-wrap justify-around">
      {cast.cast.map((member) => {
        return (
          // CastItem marks its photo as the zoom source: the Person screen grows out of
          // it and shrinks back into it on dismiss (iOS only; a plain push elsewhere).
          <Link
            key={member.creditId}
            href={{
              pathname: '/[showid]/[personid]',
              params: {
                showid: showId,
                personid: member.personId,
                personName: member.name,
                // Lets the Person screen draw this same photo before its details load,
                // so the zoom has something to land on.
                ...(member.profileURL ? { personImage: member.profileURL } : {}),
              },
            }}
            asChild>
            <Pressable>
              <CastItem castInfo={member} />
            </Pressable>
          </Link>
        );
      })}
    </View>
  );
};

export default CastContainer;
