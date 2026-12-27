import { HomePageView, useHomePageModel } from './HomePageView';

export function HomePage() {
  const model = useHomePageModel();
  return <HomePageView model={model} />;
}
