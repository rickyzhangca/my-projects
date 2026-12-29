import { zodResolver } from "@hookform/resolvers/zod";
import { InfoIcon } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import type { ICreateBlueprintFormInitialValues } from "@/components";
import { usePostGetFactorioPrintsData } from "@/hooks";
import {
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
} from "@/ui";
import { parseFactorioPrints } from "@/utils";

import { IMPORT_ERROR } from "./import-error";

interface ImportFormFactorioPrintsProps {
  onSuccess: (blueprintFormValues: ICreateBlueprintFormInitialValues) => void;
}

const schema = z.object({
  url: z
    .string()
    .url()
    .startsWith("https://factorioprints.com/view/", {
      message: "URL must start with https://factorioprints.com/view/...",
    })
    .min(1, {
      message: "Please provide a URL to the blueprint.",
    }),
});

export const ImportFormFactorioPrints = ({
  onSuccess,
}: ImportFormFactorioPrintsProps) => {
  const postGetFactorioPrintsData = usePostGetFactorioPrintsData();

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      url: "",
    },
  });

  const onSubmit = async (values: z.infer<typeof schema>) => {
    try {
      const data = await postGetFactorioPrintsData.mutateAsync(values.url);
      const blueprint = parseFactorioPrints(data);
      form.reset();
      onSuccess({
        blueprint_string: blueprint.blueprintString,
        tag_ids: [],
        title: blueprint.title,
        description: blueprint.description,
        image_url: blueprint.imageUrl,
        is_public: true,
        remixed_from_url: values.url,
        remixed_from_title: blueprint.title,
      });
    } catch (error) {
      console.error(error);
      form.setError("url", { message: IMPORT_ERROR });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3 rounded-md bg-sky-200 px-3 py-2 text-sm text-sky-700">
            <InfoIcon size={16} className="shrink-0" />
            Full credits to Factorio Prints API with respect. Fprints provides
            an equivalent API to allow importing from Fprints too!
          </div>
          <FormField
            name="url"
            rules={{ required: true }}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Paste URL</FormLabel>
                <FormControl>
                  <Input
                    placeholder="E.g. https://factorioprints.com/blueprint/1234567890"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex justify-end">
            <Button data-umami-event="import-factorio-prints" type="submit">
              Import
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
};
