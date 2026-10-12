import { useStats } from '../../hooks/useStats';
import StatsView from './StatsView';

export default function StatsContainer() {
  const stats = useStats();
  return <StatsView {...stats} />;
}
