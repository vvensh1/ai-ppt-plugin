import React from 'react';
import ReactDOM from 'react-dom';
import { HashRouter, Route, Switch } from 'react-router-dom';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import App      from './components/app';
import Dialog   from './components/dialog';
import Taskpane from './components/taskpane';
import rootReducer from './reducers';

const store = createStore(rootReducer);

ReactDOM.render(
  <Provider store={store}>
    <HashRouter>
      <Switch>
        <Route path="/"         exact component={App}      />
        <Route path="/dialog"   exact component={Dialog}   />
        <Route path="/taskpane" exact component={Taskpane} />
      </Switch>
    </HashRouter>
  </Provider>,
  document.getElementById('root'),
);
