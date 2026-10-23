import { Slot, Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';

// Keep the tabs beneath screens opened directly by a deep link or
// notification on a cold start, so Back has somewhere to go
export const unstable_settings = {
  initialRouteName: '(tabs)',
};

export default function AuthedLayout() {
  const router = useRouter();
  // useEffect(() => {
  //   router.push('/signin');
  // }, []);

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="settings"
        options={{ headerShown: false, presentation: 'fullScreenModal' }}
      />
      <Stack.Screen
        name="[showid]"
        options={{ headerShown: false }}
        // getId={({ params }) => params?.showid}
      />
      <Stack.Screen name="share/[showid]" options={{ headerShown: false, animation: 'none' }} />
      <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
      <Stack.Screen
        name="seasonslistmodal"
        options={{
          presentation: 'modal',
          title: 'Seasons',
          headerShown: false,
        }}
      />
    </Stack>
  );
}
