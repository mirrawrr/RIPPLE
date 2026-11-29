import { RouterProvider } from 'react-router-dom';
import { getBrowserRouter } from './routes';

export default function App() {
  return <RouterProvider router={getBrowserRouter()} />;
}
