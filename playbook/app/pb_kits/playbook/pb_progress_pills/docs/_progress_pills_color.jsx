import React from 'react'
import ProgressPills from '../_progress_pills'

const ProgressPillsColor = (props) => {
    return (
        <>
            <ProgressPills
                active={2}
                aria={{ label: '2 out of 3 steps complete' }}
                color="primary"
                steps={3}
                title="Primary:"
                value="In progress"
                {...props}
            />
            <ProgressPills
                active={3}
                aria={{ label: '3 out of 3 steps complete' }}
                color="success"
                steps={3}
                title="Success:"
                value="Complete"
                {...props}
            />
            <ProgressPills
                active={2}
                aria={{ label: '2 out of 3 steps complete' }}
                color="warning"
                steps={3}
                title="Warning:"
                value="Needs attention"
                {...props}
            />
            <ProgressPills
                active={1}
                aria={{ label: '1 out of 3 steps complete' }}
                color="error"
                steps={3}
                title="Error:"
                value="Action required"
                {...props}
            />
        </>
    )
}

export default ProgressPillsColor
