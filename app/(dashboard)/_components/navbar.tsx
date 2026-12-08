"use client";

import {
  OrganizationSwitcher,
  useOrganization,
  UserButton,
} from "@clerk/nextjs";
import { SearchInput } from "./search-input";
import { InviteButton } from "./invite-button";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

export const Navbar = () => {
  const { organization } = useOrganization();
  const searchParams = useSearchParams();
  const showingFavorites = searchParams.get("favorites") === "true";

  return (
    <div className="flex flex-col gap-3 p-3 sm:p-5 lg:flex-row lg:items-center">
      <div className="flex min-w-0 items-center gap-3 lg:flex-1">
        <div className="min-w-0 flex-1 lg:hidden">
          <OrganizationSwitcher
            hidePersonal
            appearance={{
              elements: {
                rootBox: {
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  width: "100%",
                  maxWidth: "376px",
                },
                organizationSwitcherTrigger: {
                  padding: "6px",
                  width: "100%",
                  borderRadius: "8px",
                  border: "1px solid #E5E7EB",
                  justifyContent: "space-between",
                  backgroundColor: "white",
                },
              },
            }}
          />
        </div>
        <div className="hidden min-w-0 flex-1 lg:block">
          <SearchInput />
        </div>
        {organization && <InviteButton />}
        <UserButton />
      </div>
      <nav aria-label="Board views" className="flex gap-2 lg:hidden">
        <Link
          href="/"
          aria-current={!showingFavorites ? "page" : undefined}
          className={`rounded-lg px-3 py-2 text-sm transition-colors ${!showingFavorites ? "bg-secondary font-medium text-secondary-foreground" : "text-muted-foreground hover:bg-muted"}`}
        >
          Team boards
        </Link>
        <Link
          href={{ pathname: "/", query: { favorites: true } }}
          aria-current={showingFavorites ? "page" : undefined}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm transition-colors ${showingFavorites ? "bg-secondary font-medium text-secondary-foreground" : "text-muted-foreground hover:bg-muted"}`}
        >
          Favorite boards
        </Link>
      </nav>
    </div>
  );
};
