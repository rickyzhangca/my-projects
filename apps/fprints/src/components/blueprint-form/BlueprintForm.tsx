import { zodResolver } from "@hookform/resolvers/zod";
import type { RenderBackground } from "@rickyzhangca/fpsr";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { create } from "zustand";

import { BlueprintString } from "@/components/blueprint-form/subcomponents/blueprint-string";
import { Description } from "@/components/blueprint-form/subcomponents/description";
import { IsPrivate } from "@/components/blueprint-form/subcomponents/is-private";
import { Tags } from "@/components/blueprint-form/subcomponents/tags";
import { Title } from "@/components/blueprint-form/subcomponents/title";
import {
  useBunnyUpload,
  useCreateBlueprint,
  useUpdateBlueprint,
} from "@/hooks";
import {
  buildFpsrMeta,
  DEFAULT_FPSR_BACKGROUND,
  isFpsrTagged,
  parseFpsrPathFromMeta,
} from "@/lib/fpsr";
import type { IBlueprint, IBlueprintDetails } from "@/supabase";
import { Button, DialogFooter, Form } from "@/ui";
import type { IBlueprintWrapper } from "@/utils";
import {
  BlueprintUtils,
  getImageWidthFromFile,
  getImageWidthFromUrl,
} from "@/utils";

import { Image } from "./subcomponents/image";
import { Remix } from "./subcomponents/remix";

const blueprintFormSchema = z
  .object({
    title: z.string().min(1, {
      message: "Please provide a title for your blueprint.",
    }),
    blueprint_string: z.string().min(1, {
      message: "Oh no, you forgot the blueprint string!",
    }),
    description: z.string().optional(),
    tag_ids: z.array(z.string()).min(1, {
      message: "Please select at least one tag.",
    }),
    image_file: z.instanceof(File).optional(),
    image_url: z.string().url().optional(),
    background: z.custom<IBlueprint["background"]>().optional(),
    fpsr_background: z.custom<RenderBackground>().optional(),
    is_public: z.boolean(),
    remixed_from_url: z.string().url().optional().or(z.literal("")),
    remixed_from_title: z.string().optional(),
  })
  .refine((data) => !!data.image_file || !!data.image_url, {
    message: "Please provide either an image file or image URL",
    path: ["image_file"],
  });

export type ICreateBlueprintFormValues = z.infer<typeof blueprintFormSchema>;
export type ICreateBlueprintFormInitialValues = ICreateBlueprintFormValues & {
  id?: string;
  meta?: string[] | null;
};

interface CreateBlueprintFormProps {
  mode: "create" | "edit";
  onSuccess: (id: string, updatedBlueprint?: IBlueprintDetails) => void;
  onCancel?: () => void;
  initialValues: ICreateBlueprintFormInitialValues;
}

/**
 * for form data, use useFormContext instead
 */
export const useBlueprintFormStore = create<{
  blueprintData: IBlueprintWrapper;
  setBlueprintData: (blueprintData: IBlueprintWrapper) => void;
  imageType: "file" | "url" | "fpsr";
  setImageType: (imageType: "file" | "url" | "fpsr") => void;
  fpsrPath: number[] | null;
  setFpsrPath: (fpsrPath: number[] | null) => void;
  selectedFpsrPath: string | null;
  setSelectedFpsrPath: (
    selectedFpsrPath: string | null | ((prev: string | null) => string | null)
  ) => void;
  isFpsrTagged: boolean;
  setIsFpsrTagged: (isFpsrTagged: boolean) => void;
}>((set) => ({
  blueprintData: {},
  setBlueprintData: (blueprintData: IBlueprintWrapper) => {
    set({
      blueprintData,
      ...(Object.keys(blueprintData).length === 0
        ? { selectedFpsrPath: null }
        : {}),
    });
  },
  imageType: "fpsr",
  setImageType: (imageType: "file" | "url" | "fpsr") => {
    set({ imageType });
  },
  fpsrPath: null,
  setFpsrPath: (fpsrPath: number[] | null) => {
    set({ fpsrPath });
  },
  selectedFpsrPath: null,
  setSelectedFpsrPath: (selectedFpsrPath) => {
    set((state) => ({
      selectedFpsrPath:
        typeof selectedFpsrPath === "function"
          ? selectedFpsrPath(state.selectedFpsrPath)
          : selectedFpsrPath,
    }));
  },
  isFpsrTagged: false,
  setIsFpsrTagged: (isFpsrTagged: boolean) => {
    set({ isFpsrTagged });
  },
}));
export const BlueprintForm = ({
  mode,
  onSuccess,
  onCancel,
  initialValues,
}: CreateBlueprintFormProps) => {
  const createBlueprint = useCreateBlueprint();
  const updateBlueprint = useUpdateBlueprint();
  const queryClient = useQueryClient();
  const bunnyUpload = useBunnyUpload();

  const blueprintData = useBlueprintFormStore((state) => state.blueprintData);
  const setBlueprintData = useBlueprintFormStore(
    (state) => state.setBlueprintData
  );

  const form = useForm<ICreateBlueprintFormValues>({
    resolver: zodResolver(blueprintFormSchema),
    defaultValues: initialValues,
  });

  useEffect(() => {
    form.reset(initialValues);
  }, [initialValues]);

  const imageType = useBlueprintFormStore((state) => state.imageType);
  const fpsrPath = useBlueprintFormStore((state) => state.fpsrPath);
  const fpsrTagged = useBlueprintFormStore((state) => state.isFpsrTagged);

  const setImageType = useBlueprintFormStore((state) => state.setImageType);
  const setFpsrPath = useBlueprintFormStore((state) => state.setFpsrPath);
  const setIsFpsrTagged = useBlueprintFormStore(
    (state) => state.setIsFpsrTagged
  );

  useEffect(() => {
    const fpsr = isFpsrTagged(initialValues.meta);
    if (fpsr) {
      setImageType("fpsr");
      setIsFpsrTagged(true);
      setFpsrPath(parseFpsrPathFromMeta(initialValues.meta) ?? null);
    } else {
      setIsFpsrTagged(false);
      setFpsrPath(null);
      if (initialValues.image_file) {
        setImageType("file");
      } else if (initialValues.image_url) {
        setImageType("url");
      } else {
        setImageType("fpsr");
      }
    }
  }, []);

  const isPending =
    bunnyUpload.isPending ||
    createBlueprint.isPending ||
    updateBlueprint.isPending;

  const onSubmit = async (values: ICreateBlueprintFormValues) => {
    let url = "";
    if (imageType === "url" && values.image_url) {
      const u = /imgur\.com\/([a-zA-Z0-9]+)/.exec(values.image_url)?.[1];
      if (u) {
        url = `https://i.imgur.com/${u}.webp`;
      } else {
        url = values.image_url;
      }
    } else if (
      (imageType === "file" || imageType === "fpsr") &&
      values.image_file
    ) {
      const { url: uploadedUrl } = await bunnyUpload.mutateAsync(
        values.image_file
      );
      url = uploadedUrl;
    } else if (imageType === "fpsr" && !values.image_file && values.image_url) {
      // Edit: keep existing Bunny URL when fpsr-tagged without re-render
      url = values.image_url;
    }

    if (!url) {
      form.setError("image_file", {
        message: "Please provide a valid image URL or file",
      });
      return;
    }

    const meta = buildFpsrMeta(initialValues.meta, {
      tagged: fpsrTagged,
      path: fpsrPath,
    });

    const blueprintProps = {
      title: values.title,
      description: values.description,
      blueprint_string: values.blueprint_string,
      image_url: url,
      type:
        BlueprintUtils.Analysis.getBlueprintType(blueprintData) || "blueprint",
      game_version: BlueprintUtils.Analysis.getGameVersion(
        "patch",
        blueprintData
      ),
      components: BlueprintUtils.Analysis.getComponents(blueprintData),
      is_public: values.is_public,
      image_original_width: values.image_file
        ? await getImageWidthFromFile(values.image_file)
        : await getImageWidthFromUrl(url),
      remixed_from_url: values.remixed_from_url || null,
      remixed_from_title: values.remixed_from_title || null,
      background: fpsrTagged ? null : values.background || "minimal",
      fpsr_background: fpsrTagged
        ? (values.fpsr_background ?? DEFAULT_FPSR_BACKGROUND)
        : null,
      meta,
    };

    if (mode === "create") {
      createBlueprint.mutate(
        {
          blueprintProps,
          tags: values.tag_ids,
        },
        {
          onSuccess: (data) => {
            void queryClient.invalidateQueries({
              queryKey: ["get-my-blueprints"],
            });
            void queryClient.invalidateQueries({
              queryKey: ["get-all-blueprints"],
            });
            form.reset();
            onSuccess(data.id);
          },
        }
      );
    } else if (mode === "edit") {
      updateBlueprint.mutate(
        {
          blueprintId: initialValues.id!,
          blueprintProps,
          tags: values.tag_ids,
        },
        {
          onSuccess: (data) => {
            form.reset();
            onSuccess(data.id);
          },
        }
      );
    }
  };

  useEffect(() => {
    if (form.getValues("title")) {
      return;
    }
    const type = BlueprintUtils.Analysis.getBlueprintType(blueprintData);
    const label =
      type === "blueprint"
        ? blueprintData.blueprint?.label
        : type === "blueprint_book"
          ? blueprintData.blueprint_book?.label
          : type === "deconstruction_planner"
            ? blueprintData.deconstruction_planner?.label
            : "";
    if (label) {
      form.setValue("title", BlueprintUtils.Analysis.cleanUpLabel(label).label);
    }
  }, [blueprintData]);

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-5"
      >
        <BlueprintString
          form={form}
          blueprintData={blueprintData}
          setBlueprintData={setBlueprintData}
        />
        <div className="flex flex-col gap-4">
          <Image />
          <Title />
          <Description />
          <Tags form={form} blueprintData={blueprintData} />
          <Remix form={form} />
          <IsPrivate />
        </div>
        <DialogFooter>
          {mode === "edit" && (
            <Button type="button" variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button
            data-umami-event={
              mode === "create" ? "create-blueprint" : "edit-blueprint"
            }
            type="submit"
            disabled={isPending}
          >
            {mode === "create"
              ? isPending
                ? "Creating..."
                : "Create"
              : isPending
                ? "Saving..."
                : "Save"}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
};
