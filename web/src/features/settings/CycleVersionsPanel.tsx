import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "../../design-system/components";
import { cycleHistory, publishCycleDraft, rollbackCycle, saveCycleDraft } from "../../shared/cycle-versions";
import type { PayloadDto } from "../../shared/payload";
export function CycleVersionsPanel({ cycleId, board }: { cycleId: string; board: unknown }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const history = useQuery({ queryKey: ["cycle-versions", cycleId], queryFn: () => cycleHistory(cycleId) });
  const refresh = () => qc.invalidateQueries({ queryKey: ["cycle-versions", cycleId] });
  const draft = useMutation({ mutationFn: () => saveCycleDraft(cycleId, board as PayloadDto), onSuccess: refresh });
  const publish = useMutation({ mutationFn: () => publishCycleDraft(cycleId), onSuccess: refresh });
  const rollback = useMutation({ mutationFn: (v: number) => rollbackCycle(cycleId, v), onSuccess: refresh });
  const items = history.data?.items ?? [];
  return (
    <section aria-label={t("canvas.versionsTitle")} className="cycles_versions">
      <Button onClick={() => draft.mutate()} loading={draft.isPending}>{t("canvas.saveDraft")}</Button>
      <Button variant="primary" onClick={() => publish.mutate()} loading={publish.isPending} disabled={!items.some((i) => i.state === "draft")}>{t("canvas.publishDraft")}</Button>
      <ul>{items.map((i) => (
        <li key={i.version}><span>v{i.version} {i.state}</span>{i.state === "published" && <Button onClick={() => rollback.mutate(i.version)} loading={rollback.isPending}>{t("canvas.rollbackVersion")}</Button>}</li>
      ))}</ul>
    </section>
  );
}
