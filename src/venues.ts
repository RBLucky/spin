import { DEFAULT_BOUNDARY, type Boundary, type Obstacle } from './collision.ts';
import { BILLS_BOUNDARY, BILLS_OBSTACLES } from './venue-layout.ts';

export type VenueId = 'the-yard' | 'bills-smoke';
export interface Venue {
  id: VenueId; name: string; label: string; tagline: string; description: string;
  sponsor: string; accent: string; obstacles: Obstacle[]; boundary: Boundary;
}

/** Layout in metres. Central stunt space stays open; the sponsor islands tighten the outer lanes. */
export const VENUES: readonly Venue[] = [
  {
    id:'the-yard', name:'The Yard', label:'01 / THE YARD',
    tagline:'Big noise. Small change.',
    description:'The neighbourhood brings the skills, the folding chairs and enough advice to fix the economy. Bring your car.',
    sponsor:'COMMUNITY RUN / ADVICE COMES STANDARD', accent:'#769ffc', obstacles:[], boundary:DEFAULT_BOUNDARY,
  },
  {
    id:'bills-smoke', name:'Bill$ N Smoke', label:'02 / BILL$ N SMOKE',
    tagline:'Big show. Small print.',
    description:'Good cars. Familiar surnames. MadBull has reserved the best view. The rest of us brought folding chairs.',
    sponsor:'PRESENTED BY MADBULL / BABY FOOD. BIG MONEY.', accent:'#d6ef78',
    obstacles:BILLS_OBSTACLES.map(o=>({...o})), boundary:BILLS_BOUNDARY,
  },
];
export const isVenueId = (value: string): value is VenueId => VENUES.some(v=>v.id===value);
export const venueById = (id: VenueId): Venue => VENUES.find(v=>v.id===id)!;
export const venueObstacles = (id: VenueId): Obstacle[] => venueById(id).obstacles.map(o=>({...o}));

export const STORY = {
  theme:'FOLLOW THE MONEY',
  soundtrack:{title:'iMali',artists:'Karyendasoul & Zakes Bantwini'},
  sponsor:'MadBull',
  slogan:'Small mouths. Big margins.',
} as const;
