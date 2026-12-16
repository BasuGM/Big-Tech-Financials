import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-transparent font-sans text-[15px] leading-none whitespace-nowrap transition-[background-color,color,box-shadow] duration-200 ease-out select-none outline-none disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary font-bold text-white hover:bg-primary-hover",
        secondary:
          "bg-secondary font-bold text-heading hover:bg-[#d7e7fd]",
        outline:
          "border-line bg-white font-normal text-body hover:bg-surface",
        ghost:
          "bg-transparent font-normal text-body hover:bg-surface",
        destructive:
          "bg-[#f8ebe6] font-bold text-loss hover:bg-[#f3ddd6]",
        link: "font-normal text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-6",
        sm: "h-9 px-4 text-sm",
        lg: "h-12 px-7",
        xs: "h-8 px-3 text-sm",
        icon: "size-11",
        "icon-xs": "size-8",
        "icon-sm": "size-9",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
