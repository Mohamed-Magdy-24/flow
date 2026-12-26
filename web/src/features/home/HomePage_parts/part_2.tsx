import { HomePageView, useHomePageModel } from './part_3';

export function HomePage() {
  const model = useHomePageModel();
  return <HomePageView model={model} />;
}
