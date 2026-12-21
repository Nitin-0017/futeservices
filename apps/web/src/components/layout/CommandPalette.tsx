import { useEffect } from "react";
import { Building2, FileText } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useAuth } from "@/context/AuthContext";
import { getNavForRole } from "@/lib/navigation";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const { user, organisation, projects, documents } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  if (!user || !organisation) return null;

  const navItems = getNavForRole(user.role);

  const run = (path: string) => {
    onOpenChange(false);
    navigate(path);
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder={`Search ${organisation.name} workspace…`}
      />
      <CommandList>
        <CommandEmpty>No matching pages, projects, or documents.</CommandEmpty>

        <CommandGroup heading="Workspace navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <CommandItem
                key={item.to}
                value={`${item.label} ${item.description}`}
                onSelect={() => run(item.to)}
              >
                <Icon className="h-4 w-4 text-[#777D77]" strokeWidth={1.75} />
                <span className="font-medium text-[#252D2B]">{item.label}</span>
                <span className="ml-auto hidden sm:inline text-[12px] text-[#949993]">
                  {item.description}
                </span>
              </CommandItem>
            );
          })}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading={`${organisation.name} projects`}>
          {projects.map((project) => (
            <CommandItem
              key={project.id}
              value={`${project.name} ${project.code} ${project.location}`}
              onSelect={() => run(`/projects/${project.id}`)}
            >
              <Building2 className="h-4 w-4 text-[#789581]" strokeWidth={1.75} />
              <span className="font-medium text-[#252D2B]">{project.name}</span>
              <span className="ml-1.5 font-mono text-[11px] text-[#777D77]">
                {project.code}
              </span>
              <span className="ml-auto text-[12px] tabular-nums text-[#949993]">
                {project.latestVersionNumber}
              </span>
            </CommandItem>
          ))}
        </CommandGroup>

        {documents.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Documents">
              {documents.map((doc) => (
                <CommandItem
                  key={doc.id}
                  value={`${doc.title} ${doc.category}`}
                  onSelect={() => run(`/projects/${doc.projectId}?tab=documents`)}
                >
                  <FileText className="h-4 w-4 text-[#777D77]" strokeWidth={1.75} />
                  <span className="font-medium text-[#252D2B]">{doc.title}</span>
                  <span className="ml-auto text-[12px] text-[#949993]">
                    {doc.category}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
