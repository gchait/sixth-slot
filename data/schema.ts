// Schema for the hand-curated files in data/games/. The build validates every
// file against it, and `pnpm data:schema` exports it, descriptions included,
// as JSON Schema for editors.
import { z } from "zod";

const identifier = z.string().regex(/^[a-z0-9-]+$/, "use the PokeAPI identifier");

const stage = z
  .int()
  .min(0)
  .describe(
    "The number of battles under `battles` beaten by then: 0 is before the first.",
  );

const storyStage = z
  .union([stage, z.literal("postgame")])
  .describe("A stage, or postgame when only obtainable in the post-game story.");

const placement = z
  .union([stage, z.literal("postgame"), z.literal("excluded")])
  .describe(
    "A stage; postgame for post-game story areas; excluded for events and rare-day " +
      "places.",
  );

const locationPlacement = z.union([
  placement,
  z
    .record(identifier, placement)
    .describe(
      "A placement for each version, for a place the versions reach at different " +
        "times.",
    ),
]);

const place = "[a-z0-9-]+(/[a-z0-9-]+)?";

const locationKey = z
  .string()
  .regex(
    new RegExp(`^${place}(@[a-z0-9-]+)?$`),
    "use location, location/area, optionally followed by @method",
  );

const encounterKey = z
  .string()
  .regex(
    new RegExp(`^${place}@[a-z0-9-]+$`),
    "use location or location/area, followed by @method",
  );

const spriteFolder = z
  .string()
  .regex(/^[a-z0-9-]+(\/[a-z0-9-]+)+$/)
  .describe(
    "Folder under sprites/pokemon/versions/ in PokeAPI's sprite repository, with " +
      "transparent backgrounds.",
  );

const starters = z.array(identifier).min(1);

const pokedex = z
  .array(identifier)
  .min(1)
  .describe("The regional Pokédex, or several when the game splits it.");

const opponent = z.strictObject({
  species: identifier,
  level: z.int().min(1).max(100),
  moves: z.array(identifier).min(1).max(4),
});

const party = z.array(opponent).min(1).max(6);

const battleVariant = z
  .strictObject({
    version: identifier.optional(),
    starter: identifier.optional(),
    name: z.string().optional(),
    party: party.optional(),
  })
  .describe(
    "What players of a version, or with a starter, meet instead: another opponent's " +
      "name, another party, or both.",
  );

const battle = z.strictObject({
  id: identifier,
  name: z
    .string()
    .optional()
    .describe("The opponent; left out when the variants name every one."),
  title: z.string(),
  postgame: z
    .boolean()
    .default(false)
    .describe(
      "A battle after the story, such as a rematch; scored only when the player " +
        "asks. These come after every story battle.",
    ),
  party: party
    .optional()
    .describe("The opponent's party; left out when the variants give every one."),
  variants: z
    .array(battleVariant)
    .default([])
    .describe(
      "Opponents that depend on the version or the player's starter, such as rivals. " +
        "Each version and starter matches at most one.",
    ),
});

export const gameSchema = z.strictObject({
  name: z.string(),
  versionGroup: identifier,
  pokedex,
  sprites: spriteFolder,
  starters,
  exclusiveGroups: z
    .array(z.array(identifier).min(2))
    .default([])
    .describe(
      "Families of which a playthrough can get only one, such as fossil choices.",
    ),
  giftsByStarter: z
    .record(identifier, identifier)
    .default({})
    .describe(
      "Gifts that depend on the player's starter: the species each starter is given.",
    ),
  locations: z
    .record(locationKey, locationPlacement)
    .describe(
      "When each PokeAPI location can first be reached, given the walkthrough's " +
        "story so far; a place behind an event with a strong opponent, such as a " +
        "villain's hideout, counts from where the walkthrough clears it. " +
        "location/area narrows a key to an area and @method to an encounter method; " +
        "the most specific key wins. Every location with encounters needs a key.",
    ),
  wrongEncounters: z
    .record(locationKey, z.array(identifier).min(1))
    .default({})
    .describe(
      "Species PokeAPI lists under a location key that the game does not have there, " +
        "left out. Each must match an encounter, so an entry fails the build once " +
        "PokeAPI is corrected.",
    ),
  missingEncounters: z
    .record(
      encounterKey,
      z
        .array(
          z.strictObject({
            species: identifier,
            levels: z.tuple([z.int().min(1), z.int().min(1)]),
          }),
        )
        .min(1),
    )
    .default({})
    .describe(
      "Encounters the game has that PokeAPI lacks, added to PokeAPI's in every " +
        "version and staged like them. Each must be missing from PokeAPI, so an " +
        "entry fails the build once PokeAPI is corrected.",
    ),
  correctedBaseStats: z
    .record(
      identifier,
      z
        .strictObject({
          hp: z.int().min(1),
          attack: z.int().min(1),
          defense: z.int().min(1),
          "special-attack": z.int().min(1),
          "special-defense": z.int().min(1),
          speed: z.int().min(1),
        })
        .partial(),
    )
    .default({})
    .describe(
      "Base stats PokeAPI gives wrongly for this game, by species: the stats the " +
        "game has. Each must differ from PokeAPI's, so an entry fails the build " +
        "once PokeAPI is corrected.",
    ),
  correctedMovePower: z
    .record(identifier, z.int().min(1))
    .default({})
    .describe(
      "Move power PokeAPI gives wrongly for this game, by move: the power the game " +
        "has. Each must differ from PokeAPI's, so an entry fails the build once " +
        "PokeAPI is corrected.",
    ),
  methods: z
    .record(identifier, storyStage)
    .default({})
    .describe(
      "Encounter methods that need an item or Badge first; unlisted methods need " +
        "nothing.",
    ),
  trades: z
    .record(
      identifier,
      z.strictObject({
        stage: stage.optional(),
        place: z
          .string()
          .optional()
          .describe("Where the trader is, when PokeAPI's location name is misleading."),
      }),
    )
    .default({})
    .describe(
      "In-game trades needing a later stage than their location, or a clearer place " +
        "name. What each trader wants comes from PokeAPI.",
    ),
  encounterConditions: z
    .record(
      z.string().regex(/^[a-z0-9*-]+$/, "use a PokeAPI condition value"),
      z.union([placement, z.literal("always")]),
    )
    .default({})
    .describe(
      "PokeAPI's encounter conditions, such as the time of day or a fossil. Every " +
        "condition on a story encounter needs an entry; * matches any text. always " +
        "counts an encounter only where it is found at the same place, the same " +
        "way, under every value of its condition, such as in every season. A Game " +
        "Corner prize (coins-N) is staged where the walkthrough's trainers have " +
        "paid twice its price in coins at ₽20 each, and excluded if the story pays " +
        "less.",
    ),
  items: z
    .record(identifier, storyStage)
    .default({})
    .describe("Evolution items and held items, by when they can first be obtained."),
  hms: z
    .record(identifier, storyStage)
    .default({})
    .describe(
      "HMs that attack, by when they are obtained; HMs can be taught to any number " +
        "of Pokémon.",
    ),
  fieldMoves: z
    .record(identifier, stage)
    .default({})
    .describe(
      "Moves used outside battle that the team must carry, by the stage from which " +
        "they work outside battle. Teams keep a member that can use each from then " +
        "on.",
    ),
  moveRelearner: storyStage
    .optional()
    .describe(
      "When the Move Reminder can first reteach level-up moves, paid with items " +
        "found without grinding; left out if the game has none or its price needs " +
        "grinding.",
    ),
  evolutionConditions: z
    .strictObject({ beauty: storyStage.optional() })
    .default({})
    .describe(
      "Evolution conditions other than level, items or trades, by when they can be " +
        "met.",
    ),
  battles: z
    .array(battle)
    .min(1)
    .describe("The story's major battles in order, then post-game battles."),
});

/** A game file, with the id its file name gives it. */
export type GameFile = z.infer<typeof gameSchema> & { id: string };
