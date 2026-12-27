import type { PayloadDto } from '../../../shared/payload';
import { DocTypeBasicsCard } from './DocTypeBasicsCard';
import { DocTypeStepsCard } from './DocTypeStepsCard';

export function DocTypeBasicsAndSteps(props: PayloadDto) {
  return (
    <>
      <DocTypeBasicsCard {...props} />
      <DocTypeStepsCard {...props} />
    </>
  );
}
