import * as Immutable from 'immutable';

const defaultState = Immutable.Map({
  isLoading: false,
  error: null,
});

export default function taskpane(state = defaultState, action) {
  switch (action.type) {
    default:
      return state;
  }
}
