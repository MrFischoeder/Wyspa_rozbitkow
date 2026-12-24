import bearded from "../assets/looks/bearded.webp";
import curly from "../assets/looks/curly.webp";
import doctor from "../assets/looks/doctor.webp";
import sailor from "../assets/looks/sailor.webp";
import type { LookId } from "../game/data/looks";

/** Obrazki do wyboru postaci. To zrzuty modeli z gry, więc po zmianie modelu trzeba je zrobić od nowa. */
export const portraits: Record<LookId, string> = { bearded, sailor, curly, doctor };
