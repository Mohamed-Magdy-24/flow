import type { PayloadDto } from '../../../shared/payload';
import { DocTypeBasicsCard } from './part_22';
import { DocTypeStepsCard } from './part_23';

export function DocTypeBasicsAndSteps(props: PayloadDto) {
  return (
    <>
      <DocTypeBasicsCard {...props} />
      <DocTypeStepsCard {...props} />
    </>
  );
}
