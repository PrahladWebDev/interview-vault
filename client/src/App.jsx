import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { Loading, Toasts } from './components/ui.jsx';
import Today from './pages/Today.jsx';

// Every page is its own file, loaded when it is opened
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const Forgot = lazy(() => import('./pages/Forgot.jsx'));
const Reset = lazy(() => import('./pages/Reset.jsx'));
const Shared = lazy(() => import('./pages/Shared.jsx'));
const Revise = lazy(() => import('./pages/Revise.jsx'));
const Mocks = lazy(() => import('./pages/Mocks.jsx'));
const Mock = lazy(() => import('./pages/Mock.jsx'));
const Quiz = lazy(() => import('./pages/Quiz.jsx'));
const Library = lazy(() => import('./pages/Library.jsx'));
const Question = lazy(() => import('./pages/Question.jsx'));
const Add = lazy(() => import('./pages/Add.jsx'));
const Collections = lazy(() => import('./pages/Collections.jsx'));
const Collection = lazy(() => import('./pages/Collection.jsx'));
const Read = lazy(() => import('./pages/Read.jsx'));
const Groups = lazy(() => import('./pages/Groups.jsx'));
const Map = lazy(() => import('./pages/Map.jsx'));
const Interviews = lazy(() => import('./pages/Interviews.jsx'));
const Progress = lazy(() => import('./pages/Progress.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

const Waiting = () => <div className="grid min-h-[60vh] place-items-center"><p role="status" className="text-soft">Opening your vault</p></div>;

function Private() {
  const { status, restore } = useAuth();
  const { pathname, search } = useLocation();
  if (status === 'loading') return <Waiting />;
  if (status === 'offline') return <div className="grid min-h-screen place-items-center p-6 text-center"><div><h1 className="mb-2 text-2xl">The server did not answer</h1><p className="mb-4 text-soft">Your login is kept. Check your internet and try again.</p><button className="btn btn-pen" onClick={restore}>Try again</button></div></div>;
  if (status === 'out') return <Navigate to="/login" replace state={{ from: pathname + search }} />;
  return <Layout><ErrorBoundary key={pathname}><Suspense fallback={<Loading />}><Outlet /></Suspense></ErrorBoundary></Layout>;
}
function GuestOnly() {
  const { status } = useAuth();
  const from = useLocation().state?.from;
  if (status === 'loading') return <Waiting />;
  return status === 'in' ? <Navigate to={from || '/'} replace /> : <Outlet />;
}

export default function App() {
  return (
    <>
      <ErrorBoundary>
        <Suspense fallback={<Waiting />}>
          <Routes>
            <Route element={<GuestOnly />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<Forgot />} />
            </Route>
            <Route path="/reset-password/:token" element={<Reset />} />
            <Route path="/shared/:shareId" element={<Shared />} />
            <Route element={<Private />}>
              <Route path="/" element={<Today />} />
              <Route path="/revise" element={<Revise />} />
              <Route path="/mocks" element={<Mocks />} />
              <Route path="/mocks/:id" element={<Mock />} />
              <Route path="/quiz" element={<Quiz />} />
              <Route path="/library" element={<Library />} />
              <Route path="/add" element={<Add />} />
              <Route path="/questions/:id" element={<Question />} />
              <Route path="/collections" element={<Collections />} />
              <Route path="/collections/:id" element={<Collection />} />
              <Route path="/collections/:id/read" element={<Read />} />
              <Route path="/topics" element={<Groups kind="topic" />} />
              <Route path="/topics/:name" element={<Library kind="topic" />} />
              <Route path="/companies" element={<Groups kind="company" />} />
              <Route path="/companies/:name" element={<Library kind="company" />} />
              <Route path="/graph" element={<Map />} />
              <Route path="/interviews" element={<Interviews />} />
              <Route path="/analytics" element={<Progress />} />
              <Route path="/settings" element={<Settings />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
      <Toasts />
    </>
  );
}
