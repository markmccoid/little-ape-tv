import { Button, Host, Image, Menu, Section, Text, Toggle, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  background,
  font,
  foregroundStyle,
  frame,
  menuActionDismissBehavior,
  offset,
  shapes,
} from '@expo/ui/swift-ui/modifiers';
import React from 'react';

import { useCustomTheme } from '~/utils/customColorTheme';

type Props = {
  tags: { id: string; name: string }[];
  selectedIds: string[];
  onToggle: (tagId: string) => void;
  onClear: () => void;
};

//~ Header button that picks several tags, badged with how many are on.
// SwiftUI rather than Stack.Toolbar.Menu: that one is rebuilt, and so closes, each
// time its badge changes.  This one stays open until you tap away.
const TagFilterMenu = ({ tags, selectedIds, onToggle, onClear }: Props) => {
  const { colors, dark } = useCustomTheme();
  const count = selectedIds.length;

  return (
    <Host style={{ width: 44, height: 44 }} colorScheme={dark ? 'dark' : 'light'}>
      <Menu
        modifiers={[
          menuActionDismissBehavior('disabled'),
          accessibilityLabel(count ? `Filter by tag, ${count} selected` : 'Filter by tag'),
        ]}
        label={
          <ZStack modifiers={[frame({ width: 44, height: 44 })]}>
            <Image systemName="tag" size={19} color={colors.text} />
            {count > 0 ? (
              <Text
                modifiers={[
                  font({ size: 11, weight: 'bold' }),
                  foregroundStyle('#ffffff'),
                  frame({ width: 17, height: 17 }),
                  background(colors.buttonDarker, shapes.circle()),
                  offset({ x: 13, y: -12 }),
                ]}>
                {String(count)}
              </Text>
            ) : null}
          </ZStack>
        }>
        <Section title="Has Every Tag">
          {tags.map((tag) => (
            <Toggle
              key={tag.id}
              label={tag.name}
              isOn={selectedIds.includes(tag.id)}
              onIsOnChange={() => onToggle(tag.id)}
            />
          ))}
        </Section>
        {count > 0 ? <Button label="Clear Tags" systemImage="xmark" onPress={onClear} /> : null}
      </Menu>
    </Host>
  );
};

export default TagFilterMenu;
