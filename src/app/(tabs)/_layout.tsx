import { Tabs } from 'expo-router';

import { FloatingTabBar } from '@/components/layout/floating-tab-bar';

/**
 * Bottom tabs follow the product flow: Home → Calendario → Esami → Progressi.
 *
 * The bar is ours, not the stock one (`components/layout/floating-tab-bar`):
 * a capsule that floats over the page, with a pill that slides between
 * slots. Everything about how it looks lives there — this file only says
 * which tabs exist and in what order.
 *
 * `tabBarStyle` is still set to `position: 'absolute'`: it's what tells the
 * navigator that screens run the full height and scroll *under* the bar.
 * Each tab screen adds its own bottom clearance via `useBottomTabBarHeight()`,
 * which the floating bar reports from its real measured height.
 */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarStyle: { position: 'absolute' },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="calendario" options={{ title: 'Calendario' }} />
      <Tabs.Screen name="esami" options={{ title: 'Esami' }} />
      <Tabs.Screen name="progressi" options={{ title: 'Progressi' }} />
    </Tabs>
  );
}
