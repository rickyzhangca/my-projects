import type { RefObject } from "react";

import {
  type LaneItem,
  type LaneWay,
  offerDeskLane,
} from "@/lib/desk/desk-lane";

import type { Trip } from "../trip";
import { type PartedItem, setSince } from "./desk-parting-items";
import { createPartedSet } from "./desk-parting-set";

/** The charge at which what is in the way is thrown clear of it. */
const KICK_LEVEL = 0.18;
/** Let go, it is back at once. */
const RETURN_SECONDS = 0.4;
/** Clear enough for the car to rise over it unseen. */
const CLEAR = 0.93;

interface PartingFrame {
  dt: number;
  /** It stands over the dark, and over anything that slid back onto it. */
  isCarRaised: boolean;
  isCharging: boolean;
  /** It stands in its spot, thawing or not. */
  isHome: boolean;
  level: number;
  now: number;
  /** How far from its spot the car is, px along its lane; ahead is less. */
  offset: number;
  trip: Trip;
}

/**
 * Clears the car's way: what lies in it, or on the car, is thrown aside as
 * the charge builds, and slides back as soon as the car's tail is past it.
 * Coming home it clears only what lies between there and its spot. Only an
 * item's place on screen moves; where the visitor left it is never touched.
 * While the 3D car drives, the time machine moves them (journey/lane.ts).
 */
export const createDeskParting = (
  bodyRef: RefObject<HTMLDivElement | null>,
  width: number,
  height: number
) => {
  const set = createPartedSet(bodyRef, width, height);
  let isParting = false;
  let isAway = false;
  let lent: readonly LaneItem[] | null = null;

  const isOut = ({ still }: PartedItem) => set.getOut() * still >= CLEAR;

  /** Measures the way ahead of the car, where there is a new one. */
  const look = ({ isCharging, isHome, level, now, trip }: PartingFrame) => {
    if (trip === "returning" && !isHome) {
      if (set.getWay() !== "home") {
        set.measure("home");
      }
    } else if (isHome && isCharging && level > 0) {
      const isNew = set.getItems().length === 0 || set.getWay() !== "out";
      if (set.isElsewhere(now) || (isNew && !isParting)) {
        set.measure("out");
      }
    }
  };

  /** Each goes home once the car is past it, or no longer needs the room. */
  const bringBack = ({
    dt,
    isCarRaised,
    isHome,
    offset,
    trip,
  }: PartingFrame) => {
    for (const item of set.getItems()) {
      const isPassed = !isHome && offset + width < item.left;
      const isFree = !(isParting || (item.isOnCar && isCarRaised));
      if (isPassed || isFree || trip === "away") {
        setSince(item, item.since + dt / RETURN_SECONDS);
      }
    }
  };

  const withdraw = offerDeskLane({
    hold: (way: LaneWay) => {
      if (way === "home") {
        set.restore();
        set.measure(way);
      }
      lent = set.lend();
      return lent;
    },
    release: () => {
      if (lent) {
        set.takeBack(lent);
        lent = null;
        isParting = false;
        // With the car gone nobody is there to watch the rest of it.
        if (isAway || set.isBack()) {
          set.restore();
        }
      }
    },
  });

  return {
    /** Nothing lies on the car any more, or did. */
    isCarClear: () =>
      set.getItems().every((item) => !item.isOnCar || isOut(item)),
    /** All the way to the slice, near enough. */
    isLaneClear: () => set.getItems().every(isOut),
    /** The time machine moves them now. */
    isLent: () => lent !== null,
    /** Everything is where the visitor left it. */
    isSettled: () => set.getItems().length === 0,
    reset: () => {
      set.restore();
      withdraw();
    },
    step: (frame: PartingFrame) => {
      isAway = frame.trip === "away";
      if (lent) {
        return;
      }
      look(frame);
      const { dt, isCharging, isHome, level, now, trip } = frame;
      const items = set.getItems();
      if (items.length === 0) {
        isParting = isCharging;
        return;
      }
      const wasOut = set.getOut();
      const isKicked = isCharging && level > (isParting ? 0 : KICK_LEVEL);
      if (trip !== "away" && (!isHome || isKicked)) {
        if (isHome && items.some(({ still }) => still < 1)) {
          set.rebase();
        }
        isParting = true;
        set.throwOut(dt);
      } else if (!isCharging || trip === "away") {
        isParting = false;
      }
      bringBack(frame);
      if (!isParting && set.isBack()) {
        set.restore();
      } else if (
        set.getOut() !== wasOut ||
        items.some(({ still }) => set.getOut() * still < 1)
      ) {
        set.write(now, isParting ? Math.min(1, level * 4) : 0);
      }
    },
  };
};
