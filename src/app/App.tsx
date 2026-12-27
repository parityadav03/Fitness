/** Chooses the page for a route, and makes sure the signed-in account may open it. */
import { MapPinOff, RotateCcw } from 'lucide-react';
import { Component, lazy, Suspense, useEffect, type ComponentType, type ReactNode } from 'react';
import { brand } from '../config/brand';
import Landing from '../features/public/Landing';
import { resetDemo, useAccount } from '../store/store';
import { Button, Empty, LinkButton, Skeleton } from '../ui/basics';
import { Toasts } from '../ui/overlays';
import { AppShell } from './AppShell';
import { DemoBar } from './DemoBar';
import { PublicShell } from './PublicShell';
import { canOpen, go, homeOf, idFrom, redirect, rolesFor, useRoute } from './router';

/** A lazily loaded page, picked from a module by export name. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const page = <K extends string, M extends Record<K, ComponentType<any>>>(load: () => Promise<M>, name: K) =>
  lazy<M[K]>(async () => ({ default: (await load())[name] }));

const info = () => import('../features/public/pages');
const auth = () => import('../features/auth/Auth');
const join = () => import('../features/auth/Onboarding');
const joinPro = () => import('../features/auth/ProOnboarding');
const market = () => import('../features/marketplace/Marketplace');
const profilePage = () => import('../features/marketplace/ProProfile');
const day = () => import('../features/today/Today');
const plan = () => import('../features/schedule/Schedule');
const workouts = () => import('../features/workouts/Workouts');
const player = () => import('../features/workouts/Player');
const nutrition = () => import('../features/nutrition/Nutrition');
const progress = () => import('../features/progress/Progress');
const team = () => import('../features/team/Team');
const me = () => import('../features/profile/Profile');
const desk = () => import('../features/pro/Desk');
const client = () => import('../features/pro/Client');
const workoutBuilder = () => import('../features/pro/WorkoutBuilder');
const mealBuilder = () => import('../features/pro/MealBuilder');
const proProfile = () => import('../features/pro/MyProfile');
const admin = () => import('../features/admin/Admin');

const HowItWorks = page(info, 'HowItWorks');
const Pricing = page(info, 'Pricing');
const About = page(info, 'About');
const ForProfessionals = page(info, 'ForProfessionals');
const Contact = page(info, 'Contact');
const Login = page(auth, 'Login');
const ForgotPassword = page(auth, 'ForgotPassword');
const Register = page(auth, 'Register');
const Onboarding = page(join, 'Onboarding');
const ProOnboarding = page(joinPro, 'ProOnboarding');
const Marketplace = page(market, 'Marketplace');
const ProProfile = page(profilePage, 'ProProfile');
const Compare = page(profilePage, 'Compare');
const Today = page(day, 'Today');
const Schedule = page(plan, 'Schedule');
const Workouts = page(workouts, 'Workouts');
const Player = page(player, 'Player');
const Nutrition = page(nutrition, 'Nutrition');
const Progress = page(progress, 'Progress');
const Team = page(team, 'Team');
const Profile = page(me, 'Profile');
const Overview = page(desk, 'Overview');
const Requests = page(desk, 'Requests');
const Clients = page(desk, 'Clients');
const Library = page(desk, 'Library');
const Client = page(client, 'Client');
const WorkoutBuilder = page(workoutBuilder, 'WorkoutBuilder');
const MealBuilder = page(mealBuilder, 'MealBuilder');
const MyProfile = page(proProfile, 'MyProfile');
const AdminOverview = page(admin, 'AdminOverview');
const Verification = page(admin, 'Verification');
const Members = page(admin, 'Members');
const Activity = page(admin, 'Activity');

/** Fetch the rest of the app once the first page is up, so moving around feels instant. */
const warmUp = () => [market, profilePage, auth, info, day, plan, desk, client, workouts, nutrition, team].forEach((load) => void load().catch(() => {}));

const FIXED: Record<string, [title: string, view: ReactNode]> = {
  'how-it-works': ['How it works', <HowItWorks />], pricing: ['Pricing', <Pricing />], about: ['About', <About />], contact: ['Contact', <Contact />],
  'for-professionals': ['For professionals', <ForProfessionals />],
  login: ['Log in', <Login />], 'forgot-password': ['Reset password', <ForgotPassword />], register: ['Create an account', <Register />],
  'register-individual': ['Create an account', <Onboarding />], 'register-trainer': ['Join as a trainer', <ProOnboarding key="trainer" kind="trainer" />],
  'register-nutritionist': ['Join as a nutritionist', <ProOnboarding key="nutritionist" kind="nutritionist" />],
  professionals: ['Find professionals', <Marketplace />], compare: ['Compare', <Compare />],
  today: ['Today', <Today />], schedule: ['Schedule', <Schedule />], workouts: ['Workouts', <Workouts />], 'workout-now': ['Workout', <Player />],
  nutrition: ['Nutrition', <Nutrition />], progress: ['Progress', <Progress />], team: ['My team', <Team />], profile: ['Profile', <Profile />],
  overview: ['Overview', <Overview />], requests: ['Requests', <Requests />], clients: ['Clients', <Clients />], library: ['Library', <Library />], 'my-profile': ['My profile', <MyProfile />],
  admin: ['Admin', <AdminOverview />], verification: ['Verification', <Verification />], members: ['Members', <Members />], activity: ['Activity', <Activity />],
};

/** Sections of the landing page that have their own link. */
const SECTIONS = new Set(['home', 'services', 'questions']);

function resolve(route: string): [title: string, view: ReactNode] {
  if (SECTIONS.has(route)) return [brand.tagline, <Landing section={route} />];
  if (FIXED[route]) return FIXED[route];
  const id = (prefix: string) => idFrom(route, prefix);
  const pro = id('pro-');
  if (pro) return ['Profile', <ProProfile key={pro} id={pro} />];
  const exercise = id('exercise-');
  if (exercise) return ['Exercise', <Workouts exercise={exercise} />];
  const food = id('food-');
  if (food) return ['Food', <Nutrition food={food} />];
  const one = id('client-');
  if (one) return ['Client', <Client key={one} id={one} />];
  const train = id('plan-workout-');
  if (train) return ['Workout plan', <WorkoutBuilder key={train} userId={train} />];
  const feed = id('plan-meals-');
  if (feed) return ['Meal plan', <MealBuilder key={feed} userId={feed} />];
  return ['Not found', <Empty icon={MapPinOff} title="That page does not exist" action={<LinkButton to="home">Go to the start</LinkButton>}>The link may be old or mistyped.</Empty>];
}

const Loading = () => (
  <div aria-busy="true" aria-label="Loading" className="grid gap-4">
    <Skeleton className="h-10 w-64" /><Skeleton className="h-44" />
    <div className="grid gap-4 sm:grid-cols-3"><Skeleton className="h-36" /><Skeleton className="h-36" /><Skeleton className="h-36" /></div>
  </div>
);

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  override componentDidCatch(error: unknown) {
    console.error(error);
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Empty icon={RotateCcw} title="Something went wrong on this page" action={<><Button onClick={() => location.reload()}>Reload</Button><Button variant="outline" onClick={() => { resetDemo(); go('home'); this.setState({ failed: false }); }}>Reset demo</Button></>}>
        Your data is still here. Reload to try again, or reset the demo to its starting point.
      </Empty>
    );
  }
}

/** Marketplace pages sit inside the dashboard for signed-in people. */
const SHARED = /^(professionals|compare|pro-.+)$/;
const inDashboard = (route: string) => SHARED.test(route) || rolesFor(route) !== null;

export function App() {
  const route = useRoute();
  const account = useAccount();
  const allowed = canOpen(route, account);

  useEffect(() => {
    if (!allowed) redirect(account ? homeOf(account.role) : 'login');
  }, [allowed, account, route]);

  const [title, view] = allowed ? resolve(route) : ['', <Loading />];
  useEffect(() => {
    document.title = route === 'home' ? brand.name : `${title}, ${brand.name}`;
    if (!SECTIONS.has(route) || route === 'home') scrollTo({ top: 0, behavior: 'instant' });
  }, [route, title]);
  useEffect(() => {
    const id = setTimeout(warmUp, 1200);
    return () => clearTimeout(id);
  }, []);

  const body = <Boundary key={route}><Suspense fallback={<Loading />}>{view}</Suspense></Boundary>;
  return (
    <>
      <DemoBar />
      {account && inDashboard(route) ? <AppShell me={account}>{body}</AppShell> : <PublicShell flush={SECTIONS.has(route)}>{body}</PublicShell>}
      <Toasts />
    </>
  );
}
