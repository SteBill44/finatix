import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { RESOURCE_LINKS } from "@/lib/siteStructure";
import { BrandText } from "@/components/BrandName";

export default function ResourcesMenu({ active = false }: { active?: boolean }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className={active ? "px-2 text-primary" : "px-2 text-muted-foreground"}>
          Resources<ChevronDown className="h-3 w-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={15} className="w-80 p-3">
        {RESOURCE_LINKS.map((link) => (
          <DropdownMenuItem key={link.path} asChild>
            <Link to={link.path} className="!flex-col !items-start gap-0.5 py-2.5 text-left">
              <span className="text-sm font-medium">{link.name}</span>
              <span className="text-xs text-muted-foreground"><BrandText text={link.description ?? ""} /></span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
