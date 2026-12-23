"use no memo";

import { useEffect, useState } from "react";

import {
  STACK_FLIGHT_MS,
  STACK_RETURN_MS,
  type StackFlight,
} from "@/lib/animation/animation";

/**
 * How long a stack's cards stay laid out after it closes, so they can fly
 * back under the cover, and which way they are flying right now.
 */
export const useStackTiming = (isExpanded: boolean) => {
  const [retainExpandedCards, setRetainExpandedCards] = useState(isExpanded);
  useEffect(() => {
    if (isExpanded) {
      setRetainExpandedCards(true);
      return;
    }
    const timer = setTimeout(
      () => setRetainExpandedCards(false),
      STACK_RETURN_MS
    );
    return () => clearTimeout(timer);
  }, [isExpanded]);
  // The render that flips isExpanded must already carry flight transitions.
  const [flight, setFlight] = useState<StackFlight | null>(null);
  const [flightFor, setFlightFor] = useState(isExpanded);
  if (flightFor !== isExpanded) {
    setFlightFor(isExpanded);
    setFlight(isExpanded ? "out" : "in");
  }
  useEffect(() => {
    if (!flight) {
      return;
    }
    const timer = setTimeout(() => setFlight(null), STACK_FLIGHT_MS);
    return () => clearTimeout(timer);
  }, [flight]);
  return { flight, retainExpandedCards };
};
