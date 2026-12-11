import { View, Text, ScrollView } from 'react-native';
import React, { useMemo } from 'react';
import { TVShowRecommendations } from '@markmccoid/tmdb_api';
import SearchItem from '~/components/search/SearchItem';
import { getDb } from '~/db/client';
import { selectSavedShowIds } from '~/db/shows';
import useImageSize from '~/utils/useImageSize';

type Props = {
  recommendations: TVShowRecommendations[] | undefined;
};
const tagRecommendations = (recommended: TVShowRecommendations[]) => {
  const savedShows = new Set(selectSavedShowIds(getDb()));
  return recommended.map((el) => {
    if (savedShows.has(el.id.toString())) {
      return {
        ...el,
        isStoredLocally: true,
      };
    }
    return {
      ...el,
      isStoredLocally: false,
    };
  });
};

//~ DetailRecommendations Component
const DetailRecommendations = ({ recommendations }: Props) => {
  const { imageHeight } = useImageSize(3);
  // Reads SQLite, so only when the list changes, not on every parent render
  const tagged = useMemo(
    () => (recommendations ? tagRecommendations(recommendations) : undefined),
    [recommendations]
  );
  if (!tagged) return <View style={{ height: imageHeight, marginBottom: 25 }} />;

  return (
    <View>
      <ScrollView horizontal contentContainerClassName="flex-row gap-2" className="p-2">
        {tagged.map((el) => {
          return <SearchItem key={el.id} searchItem={el} numColumns={3} />;
        })}
      </ScrollView>
    </View>
  );
};

export default DetailRecommendations;
