import SegmentedControl from '@react-native-segmented-control/segmented-control';
import React from 'react';

import { getInclusionIndex, getInclusionValue, InclusionState } from '~/store/store-filterCriteria';

type Props = {
  isInLineup: InclusionState;
  setIsInLineup: (inclusionState: InclusionState) => void;
};
const AddEditInLineup = ({ isInLineup, setIsInLineup }: Props) => (
  <SegmentedControl
    values={['Ignore', 'In a Lineup', 'Not in a Lineup']}
    selectedIndex={getInclusionIndex(isInLineup)}
    onChange={(event) =>
      setIsInLineup(getInclusionValue(event.nativeEvent.selectedSegmentIndex as 0 | 1 | 2))
    }
  />
);

export default AddEditInLineup;
