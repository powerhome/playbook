import React from 'react'
import { render, screen, cleanup } from '../utilities/test-utils'

import Icon from './_icon'

const testId = "icon-kit"

describe("Icon Kit", () => {
    test("renders Icon classname", () => {
        render(
            <Icon
                data={{ testid: testId }}
                fixedWidth
                icon="user"
            />
        )

        const kit = screen.getByTestId(testId)
        expect(kit).toHaveClass("pb_custom_icon svg-inline--fa svg_fw")
    })

    test("renders rotate prop", () => {[
        "90", "180", "270"].forEach((rotateProp)=> {
        render(
            <Icon
                data={{ testid: testId }}
                fixedWidth
                icon="user"
                rotation={rotateProp}
            />
        )

        const kit = screen.getByTestId(testId)
        expect(kit).toHaveClass(`pb_custom_icon svg-inline--fa rotate_${rotateProp} svg_fw`)

        cleanup()
    })
})

    test("renders flip prop", () => {
        render(
            <Icon
                data={{ testid: testId }}
                fixedWidth
                flip="horizontal"
                icon="user"
            />
        )

        const kit = screen.getByTestId(testId)
        expect(kit).toHaveClass("pb_custom_icon svg-inline--fa flip_horizontal svg_fw")
    })


    test("renders spinning icon", () => {
        render(
            <Icon
                data={{ testid: testId }}
                fixedWidth
                icon="spinner"
                spin
            />
        )

        const kit = screen.getByTestId(testId)
        expect(kit).toHaveClass("pb_custom_icon svg-inline--fa spin svg_fw")
    })

    test("renders pull icon", () => {
        render(
            <Icon
                data={{ testid: testId }}
                fixedWidth
                icon="arrow-left"
                pull="left"
            />
        )

        const kit = screen.getByTestId(testId)
        expect(kit).toHaveClass("pb_custom_icon svg-inline--fa svg_fw pull_left")
    })

    test("renders pull icon", () => {
        render(
            <Icon
                data={{ testid: testId }}
                fixedWidth
                icon="arrow-left"
                pull="left"
            />
        )

        const kit = screen.getByTestId(testId)
        expect(kit).toHaveClass("pb_custom_icon svg-inline--fa svg_fw pull_left")
    })

    test("renders border around icon", () => {
        render(
            <Icon
                border
                data={{ testid: testId }}
                fixedWidth
                icon="user"
            />
        )

        const kit = screen.getByTestId(testId)
        expect(kit).toHaveClass("pb_custom_icon svg-inline--fa svg_border svg_fw")
    })

    test("renders size prop", () => {
        ["lg",
        "sm",
        "xs",
        "1x",
        "2x",
        "3x",
        "4x",
        "5x",
        "6x",
        "7x",
        "8x",
        "9x",
        "10x"].forEach(
            (sizeProp) => {
            render(
                <Icon
                    data={{ testid: testId }}
                    icon="user"
                    size={sizeProp}
                />
            )
    
            const kit = screen.getByTestId(testId)
            expect(kit).toHaveClass(`pb_custom_icon svg-inline--fa svg_${sizeProp} svg_fw`)

            cleanup()
        }) 
    })

    test("renders fontStyle prop", () => {
        render(
            <Icon
                data={{ testid: testId }}
                fixedWidth
                fontStyle="fas"
                icon="user"
            />
        )

        const kit = screen.getByTestId(testId)
        expect(kit).toHaveClass("pb_custom_icon svg-inline--fa svg_fw")
    })

    test("renders with color prop", () => {
        render(
            <Icon
                color="primary"
                data={{ testid: testId }}
                icon="user"
            />
        )

        const kit = screen.getByTestId(testId)
        expect(kit).toHaveClass("color_primary")
    })

    describe("non-element objects", () => {
        const forgedElement = () => JSON.parse(
            '{"type":"img","props":{"id":"injected","src":"x","dangerouslySetInnerHTML":null,"data-testid":"injected"}}'
        )

        test("ignores a plain object passed as icon", () => {
            const { container } = render(<Icon icon={forgedElement()} />)

            expect(screen.queryByTestId("injected")).toBeNull()
            expect(container.querySelector("img")).toBeNull()
            expect(container).toBeEmptyDOMElement()
        })

        test("ignores a plain object passed as customIcon", () => {
            const { container } = render(
                <Icon
                    customIcon={forgedElement()}
                    data={{ testid: testId }}
                    icon="user"
                />
            )

            expect(screen.queryByTestId("injected")).toBeNull()
            expect(container.querySelector("img")).toBeNull()
            expect(screen.getByTestId(testId)).toHaveClass("pb_custom_icon svg-inline--fa")
        })

        test("still clones a genuine React element", () => {
            render(
                <Icon
                    customIcon={<svg data-testid="real-svg" />}
                    data={{ testid: testId }}
                />
            )

            expect(screen.getByTestId(testId)).toHaveClass("pb_custom_icon")
        })
    })

})
