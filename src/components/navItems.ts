import type { Route } from '../lib/router';
import type { IconName } from './Icon';

export type NavMatch = 'dashboard' | 'money' | 'rent' | 'cards' | 'more';

export interface NavItem {
  path: string;
  label: string;
  icon: IconName;
  match: NavMatch;
}

/** Primary destinations shared by the desktop header and the mobile bottom bar. */
export const NAV_ITEMS: NavItem[] = [
  { path: '/', label: 'Home', icon: 'home', match: 'dashboard' },
  { path: '/money', label: 'Money', icon: 'wallet', match: 'money' },
  { path: '/rent', label: 'Rent', icon: 'building', match: 'rent' },
  { path: '/cards', label: 'Cards', icon: 'creditCard', match: 'cards' },
  { path: '/more', label: 'More', icon: 'grid', match: 'more' },
];

export function isNavActive(route: Route, match: NavMatch): boolean {
  switch (match) {
    case 'dashboard':
      return route.name === 'dashboard';
    case 'money':
      return route.name === 'money';
    case 'rent':
      return route.name === 'rent' || route.name === 'rentDetail';
    case 'cards':
      return route.name === 'cards' || route.name === 'cardDetail';
    case 'more':
      return (
        route.name === 'more' ||
        route.name === 'transactions' ||
        route.name === 'savings' ||
        route.name === 'savingsDetail' ||
        route.name === 'people' ||
        route.name === 'person' ||
        route.name === 'settings'
      );
  }
}
