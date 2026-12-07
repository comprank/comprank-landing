import { z } from "zod";

export const PROFILE_OPTIONS = [
  { value: "coach", label: "Coach" },
  { value: "box-owner", label: "Propriétaire de box" },
  { value: "race-organizer", label: "Organisateur de course / association" },
  { value: "other", label: "Autre" },
] as const;

type ProfileValue = (typeof PROFILE_OPTIONS)[number]["value"];

export const TIMELINE_OPTIONS = [
  { value: "3-months", label: "Horizon 3 mois" },
  { value: "6-12-months", label: "Horizon 6-12 mois" },
  { value: "considering", label: "J'y réfléchis" },
  { value: "no", label: "Non" },
] as const;

type Option = { readonly value: string; readonly label: string };

type LeadContextConfig = {
  readonly title: string;
  readonly profiles: readonly ProfileValue[];
  readonly timelineQuestion: string;
  readonly emailTimelineLabel: string;
};

// The same form serves several audiences. Each context picks the profiles it
// offers (in display order) and the wording of its questions; the schema
// accepts every profile so one server action handles all of them.
export const LEAD_CONTEXTS = {
  general: {
    title: "Parlons de votre compétition",
    profiles: ["coach", "box-owner", "other"],
    timelineQuestion: "Vous organisez une compétition ?",
    emailTimelineLabel: "Organise une compétition",
  },
  backyard: {
    title: "Parlons de votre Backyard",
    profiles: ["race-organizer", "other"],
    timelineQuestion: "Vous organisez une Backyard ?",
    emailTimelineLabel: "Organise une Backyard",
  },
} as const satisfies Record<string, LeadContextConfig>;

export type LeadContext = keyof typeof LEAD_CONTEXTS;

const LEAD_CONTEXT_VALUES = Object.keys(LEAD_CONTEXTS) as [
  LeadContext,
  ...LeadContext[],
];

export function getProfileOptions(context: LeadContext) {
  const profiles: readonly ProfileValue[] = LEAD_CONTEXTS[context].profiles;
  return PROFILE_OPTIONS.filter((option) => profiles.includes(option.value)).sort(
    (a, b) => profiles.indexOf(a.value) - profiles.indexOf(b.value),
  );
}

// Keeps the radio pills rendered by the form and the values accepted by the
// schema from drifting apart: z.enum needs a non-empty tuple, which we build
// from the option list itself.
function optionValues<const T extends readonly Option[]>(
  options: T,
): [T[number]["value"], ...T[number]["value"][]] {
  return options.map((option) => option.value) as [
    T[number]["value"],
    ...T[number]["value"][],
  ];
}

export const LEAD_MAX_LENGTHS = {
  firstName: 80,
  lastName: 80,
  email: 254,
  phone: 40,
  website: 200,
} as const;

export const leadSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "Le prénom est requis.")
    .max(
      LEAD_MAX_LENGTHS.firstName,
      `Le prénom ne doit pas dépasser ${LEAD_MAX_LENGTHS.firstName} caractères.`,
    ),
  lastName: z
    .string()
    .trim()
    .min(1, "Le nom est requis.")
    .max(
      LEAD_MAX_LENGTHS.lastName,
      `Le nom ne doit pas dépasser ${LEAD_MAX_LENGTHS.lastName} caractères.`,
    ),
  email: z
    .string()
    .trim()
    .email("L'adresse email n'est pas valide.")
    .max(
      LEAD_MAX_LENGTHS.email,
      `L'adresse email ne doit pas dépasser ${LEAD_MAX_LENGTHS.email} caractères.`,
    ),
  phone: z
    .string()
    .trim()
    .max(
      LEAD_MAX_LENGTHS.phone,
      `Le numéro de téléphone ne doit pas dépasser ${LEAD_MAX_LENGTHS.phone} caractères.`,
    )
    .optional(),
  profile: z.enum(optionValues(PROFILE_OPTIONS), {
    errorMap: () => ({ message: "Sélectionnez votre profil." }),
  }),
  timeline: z.enum(optionValues(TIMELINE_OPTIONS), {
    errorMap: () => ({ message: "Indiquez où vous en êtes." }),
  }),
  context: z.enum(LEAD_CONTEXT_VALUES).default("general"),
  website: z
    .string()
    .max(
      LEAD_MAX_LENGTHS.website,
      `Ce champ ne doit pas dépasser ${LEAD_MAX_LENGTHS.website} caractères.`,
    )
    .optional(),
});

export type LeadInput = z.infer<typeof leadSchema>;

// Shared by the server action (skip the email) and the client (skip the Lead
// pixel event) so both stay in sync on what counts as a bot submission.
export function isHoneypotFilled(website: LeadInput["website"]): boolean {
  return Boolean(website);
}

export function getProfileLabel(value: LeadInput["profile"]): string {
  return PROFILE_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

export function getTimelineLabel(value: LeadInput["timeline"]): string {
  return (
    TIMELINE_OPTIONS.find((option) => option.value === value)?.label ?? value
  );
}
