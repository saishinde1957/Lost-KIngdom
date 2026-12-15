export const ITEMS = {
  'Health Potion': {
    name: 'Health Potion',
    category: 'consumable',
    icon: 'icon_health_potion',
    price: 20,
    healHp: 50,
    description: 'Restores up to 50 HP immediately, in or out of battle.',
  },
  'Mana Potion': {
    name: 'Mana Potion',
    category: 'consumable',
    icon: 'icon_mana_potion',
    price: 25,
    restoreMp: 30,
    description: 'Restores up to 30 MP immediately, in or out of battle.',
  },
  Herb: {
    name: 'Herb',
    category: 'consumable',
    icon: 'icon_herb',
    healHp: 20,
    description: 'A soothing forest herb gathered from an ancient hollow. Restores 20 HP.',
  },
  'Iron Ore': {
    name: 'Iron Ore',
    category: 'material',
    icon: 'icon_iron_ore',
    description: 'High-grade mountain ore. Bring to the Village Blacksmith to forge an Iron Sword.',
  },
  'Rare Crystal': {
    name: 'Rare Crystal',
    category: 'material',
    icon: 'icon_rare_crystal',
    restoreMp: 50,
    description: 'A luminous cavern crystal humming with arcane resonance. Can be channelled to restore 50 MP.',
  },
  'Iron Sword': {
    name: 'Iron Sword',
    category: 'weapon',
    slot: 'weapon',
    icon: 'icon_iron_sword',
    attackBonus: 8,
    description: 'Forged by the Village Blacksmith from mountain Iron Ore. Grants +8 Attack.',
  },
  'Legendary Sword': {
    name: 'Legendary Sword',
    category: 'weapon',
    slot: 'weapon',
    icon: 'icon_legendary_sword',
    attackBonus: 15,
    speedBonus: 3,
    description: 'An ancient runeblade recovered from the Dungeon. Grants +15 Attack and +3 Speed.',
  },
  'Royal Armour': {
    name: 'Royal Armour',
    category: 'armour',
    slot: 'armour',
    icon: 'icon_royal_armour',
    maxHealthBonus: 30,
    defenseBonus: 5,
    description: 'Ornate plate from the Castle armoury. Grants +30 Max HP and reduces incoming damage by 5.',
  },
  // Quest Relics & Keys
  'Forest Sigil': {
    name: 'Forest Sigil',
    category: 'quest',
    icon: 'icon_forest_sigil',
    description: 'First of the three ancient relics. Awarded by the Forest Guardian.',
  },
  'River Crystal': {
    name: 'River Crystal',
    category: 'quest',
    icon: 'icon_river_crystal',
    description: 'Second of the three ancient relics. Risen from the restored River bridge.',
  },
  'Mountain Core': {
    name: 'Mountain Core',
    category: 'quest',
    icon: 'icon_mountain_core',
    description: 'Third of the three ancient relics. Claimed from the Mountain Guardian.',
  },
  'Castle Key': {
    name: 'Castle Key',
    category: 'quest',
    icon: 'icon_castle_key',
    description: 'Unlocks the sealed Dungeon gate south of the River alongside the three relics.',
  },
  'Royal Crest': {
    name: 'Royal Crest',
    category: 'quest',
    icon: 'icon_royal_crest',
    description: 'Emblem of the Royal Commander, proving your mastery over the corrupted Castle.',
  },
  "Warden's Seal": {
    name: "Warden's Seal",
    category: 'quest',
    icon: 'icon_wardens_seal',
    description: 'Signet of the Dungeon Warden, unlocking the path toward the Heart of Eternity.',
  },
  'Heart of Eternity': {
    name: 'Heart of Eternity',
    category: 'quest',
    icon: 'icon_heart_of_eternity',
    description: 'The sacred relic reclaimed from The Fallen King to restore light to Eldoria.',
  },
};

export function getItemDef(name) {
  return (
    ITEMS[name] || {
      name,
      category: 'material',
      icon: 'icon_rare_crystal',
      description: 'A mysterious item discovered in Eldoria.',
    }
  );
}
