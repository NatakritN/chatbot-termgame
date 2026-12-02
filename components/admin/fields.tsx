import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { TAdminGameDto, TAdminPackageDto } from "@/lib/api/admin-schemas";
import { cn } from "@/lib/utils";

export function Field({
  label,
  className,
  ...props
}: React.ComponentProps<typeof Input> & { label: string }) {
  return (
    <div className={cn("space-y-1", className)}>
      <Label htmlFor={props.id ?? props.name} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Input id={props.id ?? props.name} {...props} />
    </div>
  );
}

export function Check({ label, name, defaultChecked }: { label: string; name: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="size-4 accent-primary" />
      {label}
    </label>
  );
}

export function GameFields({ game }: { game?: TAdminGameDto }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="ชื่อเกม *" name="name" defaultValue={game?.name} required />
      <Field label="slug (ใช้ใน URL) *" name="slug" defaultValue={game?.slug} placeholder="my-game" required />
      <Field label="คำอธิบาย" name="description" defaultValue={game?.description ?? ""} className="sm:col-span-2" />
      <Field label="ชื่อสกุลเงินในเกม *" name="currencyName" defaultValue={game?.currencyName} placeholder="เพชร" required />
      <Field label="URL รูปปก" name="imageUrl" defaultValue={game?.imageUrl ?? ""} placeholder="https://..." />
      <Field label="ชื่อช่อง UID" name="uidLabel" defaultValue={game?.uidLabel ?? "Player ID"} />
      <Field label="คำแนะนำการหา UID" name="uidHint" defaultValue={game?.uidHint ?? ""} />
      <Field label="ลำดับแสดง" name="sortOrder" type="number" min={0} defaultValue={game?.sortOrder ?? 0} />
      <div className="flex items-end pb-2">
        <Check label="เปิดขาย" name="isActive" defaultChecked={game?.isActive ?? true} />
      </div>
    </div>
  );
}

export function PackageFields({ pkg }: { pkg?: TAdminPackageDto }) {
  const key = pkg?.id ?? "new";
  return (
    <>
      <Field id={`name-${key}`} label="ชื่อแพ็กเกจ" name="name" defaultValue={pkg?.name} required className="min-w-36 flex-1" />
      <Field id={`amount-${key}`} label="จำนวน" name="amount" type="number" min={1} defaultValue={pkg?.amount} required className="w-24" />
      <Field id={`bonus-${key}`} label="โบนัส" name="bonus" type="number" min={0} defaultValue={pkg?.bonus ?? 0} className="w-20" />
      <Field
        id={`price-${key}`}
        label="ราคา (บาท)"
        name="priceBaht"
        type="number"
        min={0.01}
        step={0.01}
        defaultValue={pkg ? pkg.priceSatang / 100 : undefined}
        required
        className="w-28"
      />
      <Field id={`sort-${key}`} label="ลำดับ" name="sortOrder" type="number" min={0} defaultValue={pkg?.sortOrder ?? 0} className="w-16" />
      <div className="flex flex-col justify-end gap-1 pb-1">
        <Check label="ยอดนิยม" name="isPopular" defaultChecked={pkg?.isPopular} />
        <Check label="เปิดขาย" name="isActive" defaultChecked={pkg?.isActive ?? true} />
      </div>
    </>
  );
}
