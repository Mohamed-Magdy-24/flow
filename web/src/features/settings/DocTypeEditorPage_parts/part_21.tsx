/* eslint-disable @typescript-eslint/no-explicit-any */
import { DocTypeBasicsCard } from './part_22';
import { DocTypeStepsCard } from './part_23';

export function DocTypeBasicsAndSteps(props: any) {
  return (
    <>
      <DocTypeBasicsCard {...props} />
      <DocTypeStepsCard {...props} />
    </>
  );
}
