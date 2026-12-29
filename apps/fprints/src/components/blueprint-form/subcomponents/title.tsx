import {
  Input,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/ui";

export const Title = () => (
  <FormField
    name="title"
    rules={{ required: true }}
    render={({ field }) => (
      <FormItem>
        <FormLabel>Title</FormLabel>
        <FormControl>
          <Input placeholder="Enter title here" {...field} />
        </FormControl>
        <FormMessage />
      </FormItem>
    )}
  />
);
