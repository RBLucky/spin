/** Authored, calibrated delivery models; intake downloads are not automatically playable. */
export const CARS = [
  { id: 'e30', label: 'E30 / M3', name: 'BMW M3 E30' },
  { id: 'e36', label: 'E36 / SEDAN', name: 'BMW E36' },
  { id: 'bmw-2002', label: '2002 / TURBO', name: 'BMW 2002 Turbo Special' },
  { id: 'e34', label: 'E34 / 525i', name: 'BMW 525i E34' },
  { id: 'e30-pandem', label: 'E30 / PANDEM', name: 'Pandem BMW E30' },
] as const;
export type CarId = typeof CARS[number]['id'];
export function isCarId(value: string): value is CarId {
  return CARS.some(car => car.id === value);
}
