import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

import {
  useBunnyUpload,
  useCreateBlueprint,
  useUpdateBlueprint,
} from "@/hooks";
import { buildFpsrMeta, DEFAULT_FPSR_BACKGROUND } from "@/lib/fpsr";
import {
  BlueprintUtils,
  getImageWidthFromFile,
  getImageWidthFromUrl,
} from "@/utils";

import type {
  ICreateBlueprintFormInitialValues,
  ICreateBlueprintFormValues,
} from "./BlueprintForm";
import { useBlueprintFormStore } from "./BlueprintForm";

/** An error whose message is written for the person filling in the form. */
class SaveError extends Error {
  override name = "SaveError";
}

const directImageUrl = (url: string) => {
  const imgurId = /imgur\.com\/([a-zA-Z0-9]+)/u.exec(url)?.[1];
  return imgurId ? `https://i.imgur.com/${imgurId}.webp` : url;
};

const getImageWidth = async (file: File | undefined, url: string) => {
  try {
    return await (file
      ? getImageWidthFromFile(file)
      : getImageWidthFromUrl(url));
  } catch (error) {
    throw new SaveError(
      "The image could not be loaded. Check it, or use another one.",
      { cause: error }
    );
  }
};

/**
 * Uploads the image if there is one, then creates or updates the blueprint.
 * Resolves to its id, or to null with the reason in `error`.
 */
export const useSaveBlueprint = (
  mode: "create" | "edit",
  initialValues: ICreateBlueprintFormInitialValues
) => {
  const createBlueprint = useCreateBlueprint();
  const updateBlueprint = useUpdateBlueprint();
  const bunnyUpload = useBunnyUpload();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  // Trying again after a failure must not upload the same image twice.
  const uploaded = useRef<{ file: File; url: string } | null>(null);

  const upload = async (file: File) => {
    if (uploaded.current?.file === file) {
      return uploaded.current.url;
    }
    try {
      const { url } = await bunnyUpload.mutateAsync(file);
      uploaded.current = { file, url };
      return url;
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "";
      throw new SaveError(
        reason.startsWith("File size")
          ? `The image is too large. ${reason}.`
          : "The image could not be uploaded. Please try again.",
        { cause }
      );
    }
  };

  const save = async (values: ICreateBlueprintFormValues) => {
    const { blueprintData, imageType, fpsrPath, isFpsrTagged } =
      useBlueprintFormStore.getState();

    const file = imageType === "url" ? undefined : values.image_file;
    let url = "";
    if (file) {
      url = await upload(file);
    } else if (imageType === "url" && values.image_url) {
      url = directImageUrl(values.image_url);
    } else if (imageType === "fpsr" && values.image_url) {
      // Edit: keep the image when it was not rendered again.
      url = values.image_url;
    }
    if (!url) {
      throw new SaveError("Please provide a valid image URL or file.");
    }

    const blueprintProps = {
      title: values.title,
      description: values.description,
      blueprint_string: values.blueprint_string,
      image_url: url,
      type: BlueprintUtils.Analysis.getBlueprintType(blueprintData),
      game_version: BlueprintUtils.Analysis.getGameVersion(
        "patch",
        blueprintData
      ),
      components: BlueprintUtils.Analysis.getComponents(blueprintData),
      is_public: values.is_public,
      image_original_width: await getImageWidth(file, url),
      remixed_from_url: values.remixed_from_url || null,
      remixed_from_title: values.remixed_from_title || null,
      background: isFpsrTagged ? null : values.background || "minimal",
      fpsr_background: isFpsrTagged
        ? (values.fpsr_background ?? DEFAULT_FPSR_BACKGROUND)
        : null,
      meta: buildFpsrMeta(initialValues.meta, {
        tagged: isFpsrTagged,
        path: fpsrPath,
      }),
    };

    if (mode === "edit") {
      return await updateBlueprint.mutateAsync({
        blueprintId: initialValues.id!,
        blueprintProps,
        tags: values.tag_ids,
      });
    }
    const created = await createBlueprint.mutateAsync({
      blueprintProps,
      tags: values.tag_ids,
    });
    void queryClient.invalidateQueries({ queryKey: ["get-my-blueprints"] });
    void queryClient.invalidateQueries({ queryKey: ["get-all-blueprints"] });
    return created;
  };

  const saveBlueprint = async (values: ICreateBlueprintFormValues) => {
    setError(null);
    setIsPending(true);
    try {
      const { id } = await save(values);
      return id;
    } catch (cause) {
      console.error("Failed to save blueprint:", cause);
      setError(
        cause instanceof SaveError
          ? cause.message
          : "The blueprint could not be saved. Please try again."
      );
      return null;
    } finally {
      setIsPending(false);
    }
  };

  return { saveBlueprint, isPending, error };
};
