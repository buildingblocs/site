import { cn } from "@/lib/utils.ts";

export default function NavDropdownLink({
    href,
    label,
    desc,
    external,
    clamp,
}: {
    href: string;
    label: string;
    desc: string;
    external: boolean;
    clamp: boolean;
}) {
    return (
        <a
            href={href}
            target={external ? "_blank" : undefined}
            rel={external ? "noreferrer" : undefined}
            className="font-bold md:font-semibold justify-between items-center hover:bg-slate-800/75 md:p-2 py-1 rounded-xl text-lg transition flex no-underline! px-0 md:px-2 w-full"
        >
            <div className="flex flex-col">
                {label}
                <span className={cn("font-normal text-muted-foreground text-sm", clamp && "line-clamp-2")}>
                    {desc}
                </span>
            </div>
        </a>
    );
}
