export const CHARACTER_IDS = [
  'Female_Adult_01', 'Female_Adult_03', 'Female_Adult_08', 'Female_Adult_13',
  'Male_Adult_09', 'Male_Adult_12', 'Male_Adult_17', 'Male_Adult_18',
] as const;
export type CharacterId = typeof CHARACTER_IDS[number];
export const DRIVER_ID: CharacterId = 'Male_Adult_12';
export const DRIVER_MODEL = 'performer-eric' as const;
