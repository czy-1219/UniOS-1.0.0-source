import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";
export function Button({ asChild, variant = "default", className, ...props }: React.ComponentProps<"button"> & { asChild?: boolean; variant?: "default" | "secondary" | "ghost" }) {
  const Component = asChild ? Slot : "button";
  return <Component className={cn("button", variant, className)} {...props} />;
}
