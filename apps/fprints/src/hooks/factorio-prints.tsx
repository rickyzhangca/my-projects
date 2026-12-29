import { useMutation } from "@tanstack/react-query";

import { getFactorioPrintsId } from "@/utils";

export const usePostGetFactorioPrintsData = () =>
  useMutation({
    mutationKey: ["factorio-prints-data"],
    mutationFn: async (url: string) => {
      const id = getFactorioPrintsId(url);
      const response = await fetch(
        `https://facorio-blueprints.firebaseio.com/blueprints/${id}.json`
      );
      const data = await response.json();
      if (!!data && !!data.blueprintString) return data;
      throw new Error("Failed to fetch blueprint data");
    },
    onError: (error: Error) => {
      console.error("Error fetching Factorio Prints data:", error);
    },
  });
