import React from 'react';
import { Alert, Pressable, Text, useWindowDimensions } from 'react-native';

import { useCustomTheme } from '~/utils/customColorTheme';

// Space kept clear on each side of the title for the header buttons
const HEADER_BUTTON_SPACE = 72;
// Titles longer than this may not fit on two lines at the normal header size
const LONG_TITLE_LENGTH = 40;

//~ Header title for names that can be too long for the native one-line title.
//~ Wraps to two lines, in smaller text when long.  Tapping it shows the whole title,
//~ for the few that still end in "…".
//~ Not using adjustsFontSizeToFit: on iOS, RN ignores minimumFontScale and shrinks
//~ long titles until they are unreadable.
const HeaderTitle = ({ title }: { title: string }) => {
  const { colors } = useCustomTheme();
  const { width } = useWindowDimensions();

  return (
    <Pressable
      onPress={() => Alert.alert(title)}
      accessibilityRole="header"
      accessibilityLabel={title}
      style={{ maxWidth: width - HEADER_BUTTON_SPACE * 2 }}>
      <Text
        numberOfLines={2}
        maxFontSizeMultiplier={1.2}
        style={{
          color: colors.text,
          fontSize: title.length > LONG_TITLE_LENGTH ? 14 : 17,
          fontWeight: '600',
          textAlign: 'center',
        }}>
        {title}
      </Text>
    </Pressable>
  );
};

export default HeaderTitle;
