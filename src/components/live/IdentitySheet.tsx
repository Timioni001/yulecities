// Pick your surfer: a pixel sprite and a name other visitors see.
import { useState } from 'react';
import { AVATARS } from '../../../shared/hoods.ts';
import { copy } from '../../lib/copy.ts';
import { saveProfile, type Profile } from '../../lib/identity.ts';
import { room, useRoom } from '../../lib/net.ts';
import { cn } from '../../lib/utils.ts';
import { AVATAR_LABEL, AvatarArt } from '../../retro/pixels.tsx';
import { Button } from '../ui/button.tsx';
import { Sheet } from '../ui/sheet.tsx';

export function IdentitySheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const profile = useRoom((s) => s.profile);
  const [draft, setDraft] = useState<Profile>(profile);
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (o) setDraft(profile);
        onOpenChange(o);
      }}
      title={copy.identity.title}
      description={copy.identity.lede}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const p = { avatar: draft.avatar, name: draft.name.trim().slice(0, 20) || profile.name };
          saveProfile(p);
          room.setProfile(p);
          onOpenChange(false);
        }}
        className="flex flex-col gap-5"
      >
        <div className="grid grid-cols-4 gap-2">
          {AVATARS.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={draft.avatar === a}
              onClick={() => setDraft({ ...draft, avatar: a })}
              className={cn('flex aspect-square flex-col items-center justify-center gap-1 rounded-[14px] border bg-bg-2 transition-[border-color,transform] active:scale-95', draft.avatar === a ? 'border-accent' : 'border-line hover:border-line-2')}
            >
              <AvatarArt avatar={a} size={32} />
              <span className="text-[11px] text-ink-3">{AVATAR_LABEL[a]}</span>
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-2 text-[14px] font-medium">
          {copy.identity.name}
          <input
            className="h-12 rounded-[14px] border border-line bg-bg-2 px-4 text-[16px] font-normal outline-none focus:border-line-2"
            value={draft.name}
            maxLength={20}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </label>
        <Button type="submit" variant="primary" size="lg" className="w-full">
          {copy.identity.save}
        </Button>
      </form>
    </Sheet>
  );
}
