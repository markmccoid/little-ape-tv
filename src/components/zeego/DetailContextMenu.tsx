import * as Linking from 'expo-linking';
import * as ContextMenu from 'zeego/context-menu';
import { View, Text } from 'react-native';
import React from 'react';
import { nativeShareItem } from '@/utils/utils';
import { useRouter } from 'expo-router';

type Props = {
  shareLink: string | undefined;
  showId: number | undefined;
  showName: string | undefined;
  existsInSaved: boolean;
  children: React.ReactElement; // A single React element
};

const MDDetailContextMenu = ({ shareLink, showId, showName, existsInSaved, children }: Props) => {
  const router = useRouter();
  const handleShare = () => {
    const appLink = Linking.createURL(`share/${showId}`, {
      queryParams: showName ? { title: showName } : undefined,
    });
    // Both links go in the message; when `url` is also passed, many share
    // targets keep only the url and drop the message text.
    const message = [
      `${showName ?? 'Check out this show'}`,
      `Open in Little Ape TV:\n${appLink}`,
      shareLink ? `IMDB:\n${shareLink}` : undefined,
    ]
      .filter(Boolean)
      .join('\n\n');
    nativeShareItem({ message });
  };
  const handlePickImage = () => {
    router.navigate({ pathname: `/[showId]/detailimagemodal`, params: { showId: showId } });
  };
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger>{children}</ContextMenu.Trigger>
      <ContextMenu.Content>
        <ContextMenu.Item key="share" onSelect={handleShare}>
          <ContextMenu.ItemTitle>{`Share ${showName}`}</ContextMenu.ItemTitle>
          <ContextMenu.ItemIcon
            ios={{
              name: 'square.and.arrow.up',
              pointSize: 18,
              weight: 'semibold',
              scale: 'medium',
            }}></ContextMenu.ItemIcon>
        </ContextMenu.Item>
        {existsInSaved && (
          <ContextMenu.Item key="changeimage" onSelect={handlePickImage}>
            <ContextMenu.ItemTitle>{`Pick Image`}</ContextMenu.ItemTitle>
            <ContextMenu.ItemIcon
              ios={{
                name: 'photo',
                pointSize: 18,
                weight: 'semibold',
                scale: 'medium',
              }}></ContextMenu.ItemIcon>
          </ContextMenu.Item>
        )}
      </ContextMenu.Content>
    </ContextMenu.Root>
  );
};

export default MDDetailContextMenu;
