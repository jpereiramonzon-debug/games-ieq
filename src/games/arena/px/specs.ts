/**
 * Looks of every Arena fighter in pixel art: same identities, colours, clothes and gear as
 * before, and the power animation that matches each one's existing power.
 */
import type { FigSpec } from './figure';
import type { PowerStyle } from './anims';
import { ONLINE_ART } from '../roster';

export interface FighterArt {
  fig: FigSpec;
  power: PowerStyle;
}

const SANDAL = '#8a5a30';
const LEATHER = '#6a4424';
const GOLD = '#e8b830';

export const ART: Record<string, FighterArt> = {
  // ---------------------------------------------------------------- good
  jesus: {
    power: 'raise',
    fig: { skin: '#e2a272', hair: '#5a3418', hairStyle: 'long', beard: 'short', top: '#f4efe4', sleeve: 'long', skirt: 'robe', legs: '#e2a272', feet: SANDAL, sash: '#c0302a', belt: '#c0302a', mantle: '#3a5aa0' },
  },
  davi: {
    power: 'sling',
    fig: { skin: '#eaa978', hair: '#a84a1c', hairStyle: 'curly', top: '#ece0c4', sleeve: 'short', skirt: 'tunic', legs: '#eaa978', feet: LEATHER, belt: LEATHER, bracers: '#7a5030', head: { kind: 'band', color: GOLD }, weapon: { kind: 'sling', color: '#5a3a1e', accent: '#8a6a3a' } },
  },
  sansao: {
    power: 'stomp',
    fig: { build: 'strong', skin: '#c87848', hair: '#3a2210', hairStyle: 'flow', beard: 'short', top: '#e0d0a8', sleeve: 'none', skirt: 'tunic', legs: '#c87848', feet: LEATHER, belt: '#5a3a1e', bracers: '#9a7a3a' },
  },
  moises: {
    power: 'slam',
    fig: { skin: '#d8a070', hair: '#ece8e0', hairStyle: 'long', beard: 'long', top: '#8a5a3a', sleeve: 'long', skirt: 'robe', legs: '#d8a070', feet: SANDAL, belt: '#c8a870', mantle: '#3a5a9a', weapon: { kind: 'staff', color: '#7a4a24', accent: '#9a6a3a' } },
  },
  elias: {
    power: 'raise',
    fig: { skin: '#c88a5a', hair: '#3a2416', hairStyle: 'long', beard: 'long', top: '#9a7a4a', sleeve: 'long', skirt: 'robe', legs: '#c88a5a', feet: SANDAL, belt: '#4a2a14', mantle: '#6a4a2a', weapon: { kind: 'staff', color: '#6a4224', accent: '#8a5a30' } },
  },
  daniel: {
    power: 'pray',
    fig: { skin: '#d49a68', hair: '#1e140c', hairStyle: 'short', top: '#2a5a9a', sleeve: 'long', skirt: 'robe', skirtColor: '#244a86', legs: '#d49a68', feet: SANDAL, belt: GOLD, sash: GOLD, weapon: { kind: 'scroll', color: '#ece0b8', accent: '#8a6a3a' } },
  },
  josue: {
    power: 'stomp',
    fig: { build: 'strong', skin: '#c88a5a', hair: '#3a2214', hairStyle: 'short', beard: 'short', top: '#a83a2a', sleeve: 'short', skirt: 'tunic', armor: '#b08a40', legs: '#c88a5a', feet: '#5a3a1e', belt: '#5a3a1e', head: { kind: 'helmet', color: '#c89a40', accent: '#a83a2a' }, weapon: { kind: 'spear', color: LEATHER, accent: '#c8c8d0' }, shield: { color: '#8a5a2a', accent: GOLD } },
  },
  gideao: {
    power: 'flash',
    fig: { skin: '#d49a68', hair: '#5a3418', hairStyle: 'wavy', beard: 'short', top: '#5a7a3a', sleeve: 'short', skirt: 'tunic', skirtColor: '#6a6a3a', legs: '#d49a68', feet: LEATHER, belt: LEATHER, mantle: '#8a6a3a', bracers: '#6a4a2a', weapon: { kind: 'torch', color: '#6a4224' } },
  },
  gabriel: {
    power: 'dash',
    fig: { skin: '#f0c8a0', hair: '#e8c060', hairStyle: 'wavy', top: '#f8f4ec', sleeve: 'long', skirt: 'robe', legs: '#f0c8a0', feet: '#c89a40', belt: GOLD, sash: GOLD, armor: '#e0b840', wings: '#f4f0ff', weapon: { kind: 'spear', color: '#c89a30', accent: '#fff0a0' } },
  },
  pedro: {
    power: 'throw',
    fig: { build: 'strong', skin: '#e2a272', hair: '#8a8a96', hairStyle: 'wavy', beard: 'short', top: '#2e5aa0', sleeve: 'short', skirt: 'tunic', skirtColor: '#c8a878', legs: '#e2a272', feet: LEATHER, belt: '#8a6234', weapon: { kind: 'oar', color: '#8a5a30' } },
  },
  jose: {
    power: 'slam',
    fig: { skin: '#c8885a', hair: '#1e140c', hairStyle: 'short', top: '#f2eee2', sleeve: 'long', skirt: 'robe', legs: '#c8885a', feet: SANDAL, belt: GOLD, sash: '#d8382a', cape: '#2a6ad8', mantle: '#3aa04a', weapon: { kind: 'crook', color: '#7a4a24' } },
  },
  ester: {
    power: 'pray',
    fig: { fem: true, build: 'slim', skin: '#e2a272', hair: '#24140e', hairStyle: 'flow', top: '#6a2a7a', sleeve: 'long', skirt: 'robe', legs: '#e2a272', feet: '#c89a40', belt: GOLD, sash: '#2a4a9a', cape: '#8a1e3a', trim: GOLD, head: { kind: 'tiara', color: GOLD, accent: '#e03a5a' } },
  },
  salomao: {
    power: 'raise',
    fig: { skin: '#d8a070', hair: '#2a1a10', hairStyle: 'wavy', beard: 'short', top: '#f2e8d0', sleeve: 'long', skirt: 'robe', legs: '#d8a070', feet: '#c89a40', belt: GOLD, sash: '#2a4a9a', cape: '#6a1a5a', trim: GOLD, head: { kind: 'crown', color: GOLD, accent: '#d83a4a' }, weapon: { kind: 'scepter', color: GOLD, accent: '#e8e0ff' } },
  },
  // ---------------------------------------------------------------- evil
  tentador: {
    power: 'throw',
    fig: { skin: '#4a3a5a', hair: '#1a1424', hairStyle: 'none', hideFace: true, eyes: '#ff3a2a', top: '#2a2236', sleeve: 'long', skirt: 'robe', legs: '#2a2236', feet: '#1a1424', belt: '#1a1424', head: { kind: 'hood', color: '#2a2236' } },
  },
  filisteu: {
    power: 'dash',
    fig: { skin: '#c88a5a', hair: '#2a1a10', hairStyle: 'short', beard: 'short', top: '#3a5a7a', sleeve: 'short', skirt: 'tunic', skirtColor: '#2e4a64', armor: '#8a6a4a', legs: '#c88a5a', feet: LEATHER, belt: '#c8a040', head: { kind: 'plumes', color: '#c8a040', accent: '#d84a3a' }, weapon: { kind: 'spear', color: LEATHER, accent: '#c8c8d0' }, shield: { color: '#8a3a2a', accent: GOLD } },
  },
  serpentina: {
    power: 'throw',
    fig: { fem: true, build: 'slim', skin: '#6a9a5a', hair: '#1a3a1a', hairStyle: 'flow', eyes: '#f0e040', top: '#2a4a2a', sleeve: 'long', skirt: 'robe', legs: '#2a4a2a', feet: '#1e3a1e', belt: '#c8a040', scales: '#4a7a3a', head: { kind: 'hood', color: '#1e3a1e' } },
  },
  jezabel: {
    power: 'throw',
    fig: { fem: true, build: 'slim', skin: '#e2a272', hair: '#1a0e0a', hairStyle: 'flow', top: '#6a1a3a', sleeve: 'long', skirt: 'robe', legs: '#e2a272', feet: GOLD, belt: GOLD, sash: '#1a1424', cape: '#3a0a2a', trim: GOLD, head: { kind: 'tiara', color: GOLD, accent: '#a83ad8' }, weapon: { kind: 'scepter', color: GOLD, accent: '#a83ad8' } },
  },
  herodes: {
    power: 'raise',
    fig: { skin: '#d8a070', hair: '#2a1a10', hairStyle: 'short', beard: 'short', top: '#5a2a6a', sleeve: 'long', skirt: 'robe', legs: '#d8a070', feet: GOLD, belt: GOLD, cape: '#8a1e2a', trim: GOLD, head: { kind: 'crown', color: GOLD, accent: '#3ad86a' }, weapon: { kind: 'scepter', color: GOLD, accent: '#d8303a' } },
  },
  farao: {
    power: 'raise',
    fig: { skin: '#b87a4a', hair: '#1a120a', hairStyle: 'bald', top: '#f6f2e8', sleeve: 'none', skirt: 'tunic', legs: '#b87a4a', feet: GOLD, belt: GOLD, mantle: '#2a5ad8', bracers: GOLD, head: { kind: 'nemes', color: GOLD, accent: '#2a5ad8' }, weapon: { kind: 'scepter', color: GOLD, accent: '#2a5ad8' } },
  },
  nabuco: {
    power: 'slam',
    fig: { skin: '#c8885a', hair: '#0e0a08', hairStyle: 'wavy', beard: 'long', top: '#2a3a7a', sleeve: 'long', skirt: 'robe', legs: '#c8885a', feet: GOLD, belt: GOLD, sash: GOLD, cape: '#7a2a1a', trim: GOLD, head: { kind: 'kidaris', color: GOLD, accent: '#2a3a7a' }, weapon: { kind: 'scepter', color: GOLD, accent: '#ff8a2a' } },
  },
  vorag: {
    power: 'stomp',
    fig: { build: 'huge', scale: 1.08, skin: '#3a5a3a', hair: '#0a140a', hairStyle: 'none', eyes: '#9aff3a', top: '#1a2a1a', sleeve: 'none', skirt: 'tunic', skirtColor: '#2a2418', legs: '#3a5a3a', feet: '#2a3a2a', belt: '#5a3a1e', bracers: '#5a3a1e', claws: '#e8e0c0', head: { kind: 'horns', color: '#c8c0a0' } },
  },
  golias: {
    power: 'throw',
    fig: { build: 'strong', scale: 1.22, skin: '#b87a4a', hair: '#1a120a', hairStyle: 'short', beard: 'long', top: '#8a6a2a', sleeve: 'short', skirt: 'tunic', skirtColor: '#6a4a24', armor: '#9a7a3a', scales: '#7a5a2a', legs: '#b87a4a', feet: '#5a3a1e', belt: '#3a2a14', bracers: '#9a7a3a', head: { kind: 'helmet', color: '#b88a3a', accent: '#d84a3a' }, weapon: { kind: 'spear', color: LEATHER, accent: '#b8b8c8' }, shield: { color: '#9a7a3a', accent: '#d8b050' } },
  },
  malakor: {
    power: 'raise',
    fig: { build: 'huge', scale: 1.18, skin: '#3a2a4a', hair: '#0a0610', hairStyle: 'none', eyes: '#ff3a3a', top: '#1a1024', sleeve: 'long', armor: '#2a1a36', skirt: 'robe', skirtColor: '#1a1024', legs: '#1a1024', feet: '#120a18', belt: '#6a1a2a', cape: '#4a0a1a', claws: '#c8c0d8', head: { kind: 'horns', color: '#5a5a6a' } },
  },
};

// The online fighters have their looks next to their stats (roster.ts).
Object.assign(ART, ONLINE_ART);
