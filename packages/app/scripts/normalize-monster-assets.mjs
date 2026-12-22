import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const asset = path.join(appRoot, 'server/assets/monsters-savage-worlds.json')
let source = fs.readFileSync(asset, 'utf8')
if (source.charCodeAt(0) === 0xfeff) source = source.slice(1)
const monsters = JSON.parse(source)

const rules = [
  ['construct', /\b(construct|android|robot|golem|automaton|mechanical|clockwork|animated armor|inevitable)\b/i],
  ['undead', /\b(undead|zombie|skeleton|lich|ghoul|ghost|wraith|specter|vampire|mummy|death knight|revenant)\b/i],
  ['dragon', /\b(dragon|drake|wyvern|wyrm|dracolisk)\b/i],
  ['celestial', /\b(celestial|angel|archon|deva|aasimar|azata|empyreal|planetar|solar)\b/i],
  ['fiend', /\b(fiend|demon|devil|daemon|demodand|abyssal|infernal|hellhound|pit fiend)\b/i],
  ['elemental', /\b(elemental|mephit|genie|djinni|efreeti|salamander|fire spirit|air spirit|water spirit|earth spirit)\b/i],
  ['fey', /\b(fey|pixie|sprite|dryad|nymph|brownie|eladrin|buckawn|korred)\b/i],
  ['plant', /\b(plant|tree|vine|shambler|blight|spore|treant|thorn)\b/i],
  ['ooze', /\b(ooze|slime|blob|jelly|gelatinous|bog scum)\b/i],
  ['giant', /\b(giant|titan|ogre|troll|cyclops|biclops)\b/i],
  ['aberration', /\b(aberration|aboleth|beholder|illithid|mind flayer|star spawn|alien|brain|chaos beast)\b/i],
  ['beast', /\b(animal|ape|badger|bear|bat|beetle|bird|boar|cat|cheetah|crocodile|dog|eagle|fish|fox|frog|hawk|horse|insect|jaguar|leopard|lizard|mammal|monkey|owl|rat|shark|snake|spider|swarm|wasp|wolf|worm|tiger|toad|turtle|viper|whale|bulette)\b/i],
  ['humanoid', /\b(human|elf|dwarf|gnoll|goblin|orc|kobold|halfling|gnome|bugbear|centaur|merfolk|undine|tribal|warrior|soldier|bandit|cultist)\b/i],
]

function text(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return value.map(text).filter(Boolean).join(' ')
  if (typeof value === 'object') {
    const label = value.key ?? value.name ?? value.title ?? value.desc ?? value.description
    return label !== undefined ? text(label) : Object.values(value).map(text).filter(Boolean).join(' ')
  }
  return ''
}

let repaired = 0
const counts = {}
for (const monster of monsters) {
  const current = text(monster.type).trim().toLowerCase()
  if (!current || current === 'unknown') {
    const haystack = [monster.name, monster.description, monster.special_abilities, monster.actions].map(text).join(' ')
    const match = rules.find(([, pattern]) => pattern.test(haystack))
    monster.type = match?.[0] ?? 'monstrosity'
    monster.icon_type = monster.type
    repaired += 1
  }
  counts[monster.type] = (counts[monster.type] ?? 0) + 1
}

fs.writeFileSync(asset, `${JSON.stringify(monsters)}\n`, 'utf8')
console.log(`Normalized ${repaired} Savage Worlds monsters.`)
console.log(counts)
