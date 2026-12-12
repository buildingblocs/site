import { useState, useEffect, Fragment } from "react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet.tsx";
import { Separator } from "@/components/ui/separator.tsx";
import {
    ExternalLinkIcon,
    HamburgerMenuIcon,
    ArrowRightIcon,
    InfoCircledIcon,
    ExclamationTriangleIcon,
    QuestionMarkCircledIcon,
} from "@radix-ui/react-icons";
import { cn } from "@/lib/utils.ts";
import NavDropdown from "@/components/nav/dropdown.tsx";
import NavDropdownLink from "@/components/nav/dropdownLink.tsx";
import type { SiteInfo } from "@bbcs/sanity-types";
import type { NavAction, NavEmpty, NavMenuItem } from "@/lib/nav";

export type NavQuery = {
    menu: NavMenuItem[];
    siteInfo: Pick<SiteInfo, "nav"> | null;
    // where the featured pill goes (already worked out from the CMS link), or null
    featuredLink: { href: string; external: boolean } | null;
};

const separator = <Separator className="bg-white/15 my-1 md:block hidden" />;
const actionClass =
    "hover:bg-slate-800/75 md:p-2 text-base rounded-lg transition no-underline! flex justify-start items-center gap-x-2 md:gap-x-1";

const newTab = (external: boolean) =>
    external ? { target: "_blank", rel: "noreferrer" } : {};

function EmptyState({ empty }: { empty: NavEmpty }) {
    const Tag = empty.href ? "a" : "div";
    return (
        <Tag
            {...(empty.href ? { href: empty.href, ...newTab(empty.external) } : {})}
            className="font-semibold hover:bg-slate-800/75 p-2 rounded-md transition flex flex-col no-underline!"
        >
            {empty.message}
            <span className="font-normal text-muted-foreground">
                {empty.desc}
            </span>
        </Tag>
    );
}

function ActionLink({ action, className }: { action: NavAction; className?: string }) {
    return (
        <a
            href={action.href}
            {...newTab(action.external)}
            className={cn(className, actionClass)}
        >
            {action.label}
            <ArrowRightIcon className="min-w-5 h-5 md:min-w-3" />
        </a>
    );
}

function Dropdown({ item }: { item: Extract<NavMenuItem, { kind: "dropdown" }> }) {
    const sections = [
        (item.empty || item.entries.length > 0) && (
            <Fragment key="entries">
                {item.empty && <EmptyState empty={item.empty} />}
                {item.entries.map(({ key, ...entry }) => (
                    <NavDropdownLink key={key} {...entry} />
                ))}
            </Fragment>
        ),
        item.more && (
            <ActionLink key="more" action={item.more} className="md:font-semibold" />
        ),
        item.seeAll && <ActionLink key="seeAll" action={item.seeAll} />,
    ].filter((section) => !!section);

    return (
        <NavDropdown name={item.label}>
            {sections.map((section, index) => (
                <Fragment key={section.key}>
                    {index > 0 && separator}
                    {section}
                </Fragment>
            ))}
        </NavDropdown>
    );
}

export default function Nav({
    data,
    initialPathname = "",
}: {
    data: NavQuery;
    initialPathname?: string;
}) {
    const [openSheet, setOpenSheet] = useState(false);
    const [pathname, setPathname] = useState(initialPathname);

    useEffect(() => {
        const close = () => setOpenSheet(false);
        const updatePathname = () => setPathname(window.location.pathname);

        document.addEventListener("astro:before-preparation", close);
        document.addEventListener("astro:after-swap", close);
        document.addEventListener("astro:after-swap", updatePathname);
        document.addEventListener("astro:page-load", updatePathname);

        return () => {
            document.removeEventListener("astro:before-preparation", close);
            document.removeEventListener("astro:after-swap", close);
            document.removeEventListener("astro:after-swap", updatePathname);
            document.removeEventListener("astro:page-load", updatePathname);
        };
    }, []);

    type bannerStatus = "info" | "alert" | "warn";

    function getBannerIcon(type: bannerStatus) {
        switch (type) {
            case "info":
                return <QuestionMarkCircledIcon />;
            case "alert":
                return <InfoCircledIcon />;
            case "warn":
                return <ExclamationTriangleIcon />;
        }
    }

    const bannerBackgrounds: Record<bannerStatus, string> = {
        info: "bg-blue-500",
        alert: "bg-orange-500",
        warn: "bg-red-500",
    };

    function Links() {
        return (
            <>
                {data.menu.map((item) =>
                    item.kind === "link" ? (
                        <a
                            key={item.key}
                            href={item.href}
                            {...newTab(item.external)}
                            className="flex justify-between items-center font-medium rounded-2xl md:rounded-md px-2 transition md:hover:bg-white md:hover:text-black"
                        >
                            {item.label}
                        </a>
                    ) : (
                        <Dropdown key={item.key} item={item} />
                    ),
                )}
            </>
        );
    }

    return (
        <div
            data-site-nav
            data-featured={
                data?.siteInfo?.nav?.featured?.showFeatured && data.featuredLink
                    ? ""
                    : undefined
            }
            className={cn(
                "top-0 inset-x-0 z-20 mb-4 pointer-events-none",
                pathname === "/" ? "fixed" : "sticky",
            )}
        >
            {data?.siteInfo?.nav?.banner?.showBanner && (
                <div
                    className={cn(
                        "pointer-events-auto px-5 flex items-center justify-center py-2 font-medium gap-2",
                        bannerBackgrounds[
                            data.siteInfo.nav.banner.type as bannerStatus
                        ],
                    )}
                >
                    <span className="shrink-0">
                        {getBannerIcon(
                            data.siteInfo.nav.banner.type as bannerStatus,
                        )}
                    </span>
                    {data.siteInfo.nav.banner.message}
                </div>
            )}
            <div className="h-15 px-3 md:pl-7 md:pr-3 flex-row-reverse md:flex-row flex gap-x-2 lg:gap-x-4">
                {/* first nav pill */}
                <div data-nav-pill className="pointer-events-auto shrink-0 px-5 md:px-4 rounded-full mt-4 bg-slate-900/50 backdrop-filter backdrop-blur-[2px] button gap-x-4 md:gap-x-2 flex items-center">
                    {/* logo */}
                    <a href="/">
                        <img
                            src="/colour_sidetext_dark.svg"
                            alt="BuildingBloCS logo"
                            className="w-full h-7 mr-1 md:flex hidden"
                        />
                        <img
                            src="/favicon.svg"
                            alt="BuildingBloCS logo"
                            className="w-full h-5 mr-1 md:hidden flex"
                        />
                    </a>

                    <Separator orientation="vertical" className="bg-white/15" />

                    {/* start of desktop links */}
                    <div className="gap-x-2 md:flex hidden text-sm">
                        {Links()}
                    </div>

                    {/* start of mobile links */}
                    <div className="md:hidden flex">
                        <Sheet open={openSheet} onOpenChange={setOpenSheet}>
                            <SheetTrigger aria-label="Navigation Menu">
                                <HamburgerMenuIcon className="w-6 h-6" />
                            </SheetTrigger>
                            <SheetContent>
                                <div
                                    onClick={(e) => {
                                        if (
                                            (e.target as HTMLElement).closest(
                                                "a",
                                            )
                                        ) {
                                            setOpenSheet(false);
                                        }
                                    }}
                                    className="px-5 flex flex-col justify-center h-full text-xl gap-y-2 font-medium relative bg-slate-800"
                                >
                                    {Links()}
                                </div>
                            </SheetContent>
                        </Sheet>
                    </div>
                </div>

                {/* second nav pill */}
                {data?.siteInfo?.nav?.featured?.showFeatured && data.featuredLink && (
                    <a
                        className="pointer-events-auto h-15 flex min-w-0 max-w-[50vw]"
                        href={data.featuredLink.href}
                    >
                        <div className="px-4 pr-2 rounded-full mt-4 bg-slate-900/50 hover:bg-slate-800/50 transition backdrop-filter backdrop-blur-[2px] button flex items-center gap-x-3 text-md font-bold min-w-0 w-full">
                            <p className="lg:block hidden">
                                {data.siteInfo.nav.featured.message}
                            </p>
                            <p className="lg:hidden block truncate flex-1 min-w-0">
                                {data.siteInfo.nav.featured.smallMessage}
                            </p>
                            <div className="bg-[#FF9900] rounded-full p-1 px-1.5 transition flex gap-x-2 items-center text-black shrink-0">
                                {data.featuredLink.external ? (
                                    <ExternalLinkIcon className="w-4 h-5" />
                                ) : (
                                    <ArrowRightIcon className="w-4 h-5" />
                                )}
                            </div>
                        </div>
                    </a>
                )}
            </div>
        </div>
    );
}
