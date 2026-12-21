import React from "react";
import { render, screen, act, within, waitFor, fireEvent } from "../utilities/test-utils";
import intlTelInput from "intl-tel-input";
import PhoneNumberInput from "./_phone_number_input";
import PbPhoneNumberInput from "./index";
import {
  loadPhoneNumberUtils,
  loadUtilsModule,
  trackUtilsLoad,
  UTILS_PENDING_MESSAGE,
} from "./phoneNumberUtils";

jest.mock("intl-tel-input", () => {
  const actual = jest.requireActual("intl-tel-input")
  const actualDefault = actual.default || actual
  const fn = jest.fn((input, options) => {
    const instance = actualDefault(input, options)
    jest.spyOn(instance, "destroy")
    jest.spyOn(instance, "getSelectedCountryData")
    jest.spyOn(instance, "getValidationError")
    jest.spyOn(instance, "isValidNumber")
    return instance
  })
  fn.getCountryData = actualDefault.getCountryData.bind(actualDefault)
  fn.loadUtils = actualDefault.loadUtils
  for (const key of ["instances", "startedLoadingUtilsScript", "utils"]) {
    Object.defineProperty(fn, key, {
      get: () => actualDefault[key],
      set: (value) => { actualDefault[key] = value },
    })
  }
  return { __esModule: true, default: fn }
})

// Jest cannot load the ESM utils build from node_modules; reuse the copy bundled in intlTelInputWithUtils.
jest.mock("intl-tel-input/utils", () => {
  const withUtils = jest.requireActual("intl-tel-input/build/js/intlTelInputWithUtils.js")
  return { __esModule: true, default: (withUtils.default || withUtils).utils }
})

let loadedUtils

// Most tests expect the utils to be ready, as they are once the lazy chunk has loaded.
beforeAll(async () => {
  await loadPhoneNumberUtils()
  loadedUtils = intlTelInput.utils
})

// Puts intl-tel-input back in its "utils still downloading" state. Call the returned function to
// finish loading, or its .fail() to simulate the chunk failing to load.
const holdUtilsLoading = () => {
  const loadUtils = intlTelInput.loadUtils
  let resolveUtils
  let rejectUtils
  const pendingUtils = new Promise((resolve, reject) => {
    resolveUtils = resolve
    rejectUtils = reject
  })

  intlTelInput.utils = undefined
  intlTelInput.startedLoadingUtilsScript = false
  // Same wrapper as the real loader, around a download the test controls
  jest.spyOn(intlTelInput, "loadUtils").mockImplementation(() => loadUtils(trackUtilsLoad(() => pendingUtils)))

  const finish = () => act(async () => {
    resolveUtils({ default: loadedUtils })
    await pendingUtils
  })
  finish.fail = () => act(async () => {
    rejectUtils(new Error("chunk failed"))
    await pendingUtils.catch(() => undefined)
  })
  return finish
}

const restoreLoadedUtils = () => {
  jest.restoreAllMocks()
  intlTelInput.utils = loadedUtils
  intlTelInput.startedLoadingUtilsScript = true
}

const testId = "phoneNumberInput";

test("should be disabled", () => {
    const props = {
        disabled: true,
        id: testId,
    };

    render(<PhoneNumberInput {...props} />);
    const kit = screen.getByRole("textbox");
    expect(kit).toBeDisabled();
});

test("should be enabled by default", () => {
    const props = {
        id: testId,
    };

    render(<PhoneNumberInput {...props} />);
    const kit = screen.getByRole("textbox");
    expect(kit).not.toBeDisabled();
});

test("should have label", () => {
    const label = "Phone Number";
    const props = {
        id: testId,
        label,
    };

    render(<PhoneNumberInput {...props} />);
    const kit = screen.getByText(label);
    expect(kit).toBeInTheDocument();
});

test("should pass data prop", () => {
    const props = {
        data: { testid: testId },
        id: testId,
    };

    render(<PhoneNumberInput {...props} />);
    const kit = screen.getByTestId(testId);
    expect(kit).toBeInTheDocument();
});

test("should pass className prop", () => {
    const className = "custom-class-name";
    const props = {
        className,
        data: { testid: testId },
        id: testId,
    };

    render(<PhoneNumberInput {...props} />);
    const kit = screen.getByTestId(testId);
    expect(kit).toHaveClass(className);
});

test("should pass value prop", () => {
    const value = "1234567890";
    const props = {
        id: testId,
        value,
    };

    render(<PhoneNumberInput {...props} />);
    const kit = screen.getByRole("textbox");
    expect(kit).toHaveDisplayValue(value);
});

//TODO: test required field presence
test("should pass required prop", () => {
    const props = {
        id: testId,
    };

    render(
        <PhoneNumberInput
            required
            {...props}
        />
    );
    const kit = screen.getByRole("textbox");
    expect(kit).toHaveAttribute("required");
});

test("should have error attribute when invalid", () => {
  const props = {
      id: testId,
      error: "Something isn't right here."
  };

  render(
      <PhoneNumberInput
          {...props}
      />
  );
  const kit = screen.getByRole("textbox");
  expect(kit).toHaveAttribute("error");
});

test("should trigger callback", () => {
  const handleOnValidate = jest.fn((valid) => valid)

  const props = {
      id: testId,
      onValidate: handleOnValidate
  };

  render(
      <PhoneNumberInput
          {...props}
      />
  );

  expect(handleOnValidate).toHaveBeenCalledWith(true)
});

test("should format phone number as '555-555-5555' with formatAsYouType and 'us' country", () => {
    const props = {
        initialCountry: 'us',
        formatAsYouType: true,
        id: testId,
    };

    render(<PhoneNumberInput {...props} />);

    const input = screen.getByRole("textbox");
    
    act(() => {
        input.value = "5555555555";
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    expect(input.value).toBe("555-555-5555");
});

test("should pass countrySearch prop to component", () => {
    window.intlTelInput = jest.fn(() => ({
      getSelectedCountryData: jest.fn(() => ({})),
      isValidNumber: jest.fn(() => true),
      getValidationError: jest.fn(() => 0),
    }));
    
    const props = {
      id: testId,
      countrySearch: true,
      data: { testid: 'phone-input-with-search' }
    };
  
    render(<PhoneNumberInput {...props} />);

    const wrapper = screen.getByTestId('phone-input-with-search');
    expect(wrapper).toBeInTheDocument();
});

test("renders required indicator asterisk when requiredIndicator is true", () => {
    const props = {
        data: { testid: testId },
        id: testId,
        label: "Required Phone Number",
        requiredIndicator: true,
    };

    render(<PhoneNumberInput {...props} />);

    const kit = screen.getByTestId(testId);
    const label = within(kit).getByText(/Required Phone Number/);
    expect(label).toBeInTheDocument();
    expect(kit).toHaveTextContent("*");
});

test("does not render required indicator asterisk when requiredIndicator is false", () => {
    const props = {
        data: { testid: testId },
        id: testId,
        label: "Phone Number",
    };

    render(<PhoneNumberInput {...props} />);

    const kit = screen.getByTestId(testId);
    const label = within(kit).getByText(/Phone Number/);
    expect(label).toBeInTheDocument();
    expect(kit).not.toHaveTextContent("*");
});

test("has no intl-tel example placeholder by default (showPlaceholder false)", async () => {
    const props = {
        id: testId,
        initialCountry: "us",
    };
    render(<PhoneNumberInput {...props} />);
    const input = screen.getByRole("textbox");
    await waitFor(() => {
        expect(input.closest(".iti")).toBeTruthy();
    });
    expect(!input.getAttribute("placeholder") || input.getAttribute("placeholder") === "").toBe(true);
});

test("optionally shows example placeholder when showPlaceholder is true; hides on focus and returns on blur if empty", async () => {
    const props = {
        id: testId,
        initialCountry: "us",
        showPlaceholder: true,
    };
    render(<PhoneNumberInput {...props} />);
    const input = screen.getByRole("textbox");

    await waitFor(() => {
        expect(input.closest(".iti")).toBeTruthy();
    });
    await waitFor(() => {
        expect((input.getAttribute("placeholder") || "").length).toBeGreaterThan(0);
    });

    const whenIdle = input.getAttribute("placeholder");

    act(() => {
        fireEvent.focus(input);
    });
    expect(input.getAttribute("placeholder") || "").toBe("");

    act(() => {
        fireEvent.blur(input);
    });
    expect(input.getAttribute("placeholder")).toBe(whenIdle);
});

test("restores latest placeholder on blur after country change", async () => {
    const props = {
        id: testId,
        initialCountry: "us",
        showPlaceholder: true,
    };

    render(<PhoneNumberInput {...props} />);
    const input = screen.getByRole("textbox");

    await waitFor(() => {
        expect(input.closest(".iti")).toBeTruthy();
    });

    // Simulate focus behavior
    act(() => {
        fireEvent.focus(input);
    });
    expect(input.getAttribute("placeholder") || "").toBe("");

    // Simulate library updating placeholder due to country change while focused.
    input.setAttribute("placeholder", "+93 123 456 7890");
    act(() => {
        input.dispatchEvent(new Event("countrychange", { bubbles: true }));
    });

    // Blur should restore the latest country placeholder.
    act(() => {
        fireEvent.blur(input);
    });
    await waitFor(() => {
        expect(input.getAttribute("placeholder")).toBe("+93 123 456 7890");
    });
});

describe("before the phone number utils load", () => {
  afterEach(restoreLoadedUtils)

  test("defers blur validation until the utils load", async () => {
    const finishLoadingUtils = holdUtilsLoading()
    const isValid = jest.fn()

    render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
          isValid={isValid}
          required
      />
    )
    const input = screen.getByRole("textbox")

    fireEvent.change(input, { target: { value: "55" } })
    fireEvent.blur(input)

    expect(screen.queryByText(/Invalid United States phone number/)).toBeNull()
    expect(isValid).not.toHaveBeenCalled()

    await finishLoadingUtils()

    await waitFor(() => {
      expect(screen.getByText("Invalid United States phone number (too short)")).toBeInTheDocument()
    })
    expect(isValid).toHaveBeenCalledWith(false)
  })

  test("validate() resolves with the utils-based error once they load", async () => {
    const finishLoadingUtils = holdUtilsLoading()
    const ref = React.createRef()

    render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
          ref={ref}
          value="55"
      />
    )

    const result = ref.current.validate()
    expect(result).toBeInstanceOf(Promise)

    await finishLoadingUtils()

    await expect(result).resolves.toBe("Invalid United States phone number (too short)")
  })

  test("validate() checks the latest value when the utils load", async () => {
    const finishLoadingUtils = holdUtilsLoading()
    const ref = React.createRef()

    render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
          ref={ref}
          value="55"
      />
    )

    const result = ref.current.validate()
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "" } })

    await finishLoadingUtils()

    await expect(result).resolves.toBe(true)
  })

  test("blocks native submit until the utils load", async () => {
    const finishLoadingUtils = holdUtilsLoading()

    render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
      />
    )
    const input = screen.getByRole("textbox")

    fireEvent.change(input, { target: { value: "55" } })
    fireEvent.blur(input)

    expect(input.validationMessage).toBe(UTILS_PENDING_MESSAGE)

    await finishLoadingUtils()

    await waitFor(() => {
      expect(input.validationMessage).toBe("Invalid United States phone number (too short)")
    })
  })

  test("blocks native submit during the blur, before React effects run", () => {
    holdUtilsLoading()

    render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
      />
    )
    const input = screen.getByRole("textbox")
    fireEvent.change(input, { target: { value: "55" } })

    // Runs after React's onBlur handler but before act() flushes effects, like a submit
    // that the browser checks right after the blur
    let messageDuringBlur
    const readMessage = () => { messageDuringBlur = input.validationMessage }
    document.body.addEventListener("focusout", readMessage)
    fireEvent.blur(input)
    document.body.removeEventListener("focusout", readMessage)

    expect(messageDuringBlur).toBe(UTILS_PENDING_MESSAGE)
  })

  test("keeps native submit blocked across re-renders while the utils load", () => {
    holdUtilsLoading()

    render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
      />
    )
    const input = screen.getByRole("textbox")

    fireEvent.change(input, { target: { value: "55" } })
    fireEvent.blur(input)
    fireEvent.change(input, { target: { value: "555" } })

    expect(input.validationMessage).toBe(UTILS_PENDING_MESSAGE)
  })

  test("keeps the error prop for its value if the utils fail to load", async () => {
    const finishLoadingUtils = holdUtilsLoading()

    render(
      <PhoneNumberInput
          error="Already taken"
          id={testId}
          initialCountry="us"
          value="5555555555"
      />
    )
    const input = screen.getByRole("textbox")

    fireEvent.blur(input)
    await finishLoadingUtils.fail()

    await waitFor(() => {
      expect(input.validationMessage).toBe("Already taken")
    })

    fireEvent.change(input, { target: { value: "5555555556" } })
    fireEvent.blur(input)

    await waitFor(() => {
      expect(input.validationMessage).toBe("")
    })
  })

  test("does not block native submit on an emptied field while the utils load", () => {
    holdUtilsLoading()

    render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
      />
    )
    const input = screen.getByRole("textbox")

    fireEvent.change(input, { target: { value: "55" } })
    fireEvent.blur(input)
    expect(input.validationMessage).toBe(UTILS_PENDING_MESSAGE)

    fireEvent.change(input, { target: { value: "" } })
    expect(input.validationMessage).toBe("")
  })

  test("clearField() cancels a validation waiting for the utils", async () => {
    const finishLoadingUtils = holdUtilsLoading()
    const ref = React.createRef()

    render(
      <PhoneNumberInput
          data={{ testid: testId }}
          id={testId}
          initialCountry="us"
          ref={ref}
          required
      />
    )
    const input = screen.getByRole("textbox")

    fireEvent.change(input, { target: { value: "55" } })
    fireEvent.blur(input)
    act(() => { ref.current.clearField() })

    await finishLoadingUtils()

    expect(input.validity.customError).toBe(false)
    expect(screen.getByTestId(testId)).not.toHaveAttribute("data-pb-phone-validation-error")
  })

  test("validate() checks the latest value if the utils fail to load", async () => {
    const finishLoadingUtils = holdUtilsLoading()
    const ref = React.createRef()

    render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
          ref={ref}
          required
          value="55"
      />
    )

    const result = ref.current.validate()
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "" } })

    await finishLoadingUtils.fail()

    await expect(result).resolves.toBe("Missing phone number")
  })

  test("clearField() cancels a validate() waiting for the utils", async () => {
    const finishLoadingUtils = holdUtilsLoading()
    const ref = React.createRef()

    render(
      <PhoneNumberInput
          data={{ testid: testId }}
          id={testId}
          initialCountry="us"
          ref={ref}
          required
          value="55"
      />
    )
    const input = screen.getByRole("textbox")

    const result = ref.current.validate()
    act(() => { ref.current.clearField() })

    await finishLoadingUtils()

    await expect(result).resolves.toBe(true)
    expect(input.validity.customError).toBe(false)
    expect(screen.getByTestId(testId)).not.toHaveAttribute("data-pb-phone-validation-error")
  })

  test("validate() clears a fixed error if the utils fail to load", async () => {
    const finishLoadingUtils = holdUtilsLoading()
    const ref = React.createRef()

    render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
          ref={ref}
      />
    )
    const input = screen.getByRole("textbox")

    fireEvent.change(input, { target: { value: "55a" } })
    fireEvent.blur(input)
    expect(input.validationMessage).toBe("Invalid United States phone number (enter numbers only)")

    fireEvent.change(input, { target: { value: "5555555555" } })
    const result = ref.current.validate()

    await finishLoadingUtils.fail()

    await expect(result).resolves.toBe(true)
    expect(screen.queryByText(/Invalid United States phone number/)).toBeNull()
    expect(input.validationMessage).toBe("")
  })

  test("blocks a hidden-input submit until the number can be formatted", async () => {
    const finishLoadingUtils = holdUtilsLoading()
    const onSubmit = jest.fn((event) => event.preventDefault())

    const { container } = render(
      <form onSubmit={onSubmit}>
        <PhoneNumberInput
            hiddenInputs
            id={testId}
            initialCountry="gb"
            name="phone"
        />
      </form>
    )
    const form = container.querySelector("form")
    const input = screen.getByRole("textbox")

    fireEvent.change(input, { target: { value: "020 7946 0018" } })

    expect(fireEvent.submit(form)).toBe(false)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(input.validationMessage).toBe(UTILS_PENDING_MESSAGE)

    await finishLoadingUtils()
    fireEvent.submit(form)

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(container.querySelector("input[name='phone_full']").value).toBe("+442079460018")
  })

  test("a blocked submit after a failed load validates with the retried utils", async () => {
    const finishLoadingUtils = holdUtilsLoading()
    const { container } = render(
      <form onSubmit={(event) => event.preventDefault()}>
        <PhoneNumberInput
            hiddenInputs
            id={testId}
            initialCountry="us"
            name="phone"
        />
      </form>
    )
    await finishLoadingUtils.fail()

    // The retry the blocked submit starts succeeds
    let finishRetry
    const retry = new Promise((resolve) => { finishRetry = resolve })
    intlTelInput.loadUtils.mockRestore()
    const loadUtils = intlTelInput.loadUtils
    jest.spyOn(intlTelInput, "loadUtils").mockImplementation(() => loadUtils(trackUtilsLoad(() => retry)))

    const input = screen.getByRole("textbox")
    fireEvent.change(input, { target: { value: "555" } })
    fireEvent.submit(container.querySelector("form"))

    expect(input.validationMessage).toBe(UTILS_PENDING_MESSAGE)
    await act(async () => {
      finishRetry({ default: loadedUtils })
      await retry
    })

    expect(input.validationMessage).toMatch(/Invalid United States phone number/)
  })

  test("a blocked submit keeps the error the field already shows", () => {
    holdUtilsLoading()
    const { container } = render(
      <form onSubmit={(event) => event.preventDefault()}>
        <PhoneNumberInput
            hiddenInputs
            id={testId}
            initialCountry="us"
            name="phone"
        />
      </form>
    )
    const input = screen.getByRole("textbox")

    fireEvent.change(input, { target: { value: "5a5" } })
    fireEvent.blur(input)
    fireEvent.submit(container.querySelector("form"))

    expect(input.validationMessage).toMatch(/enter numbers only/)
  })

  test("keeps the submit block until an invalid number's error is set", async () => {
    const finishLoadingUtils = holdUtilsLoading()

    render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
      />
    )
    const input = screen.getByRole("textbox")

    fireEvent.change(input, { target: { value: "555" } })
    fireEvent.blur(input)

    const setCustomValidity = input.setCustomValidity.bind(input)
    const messages = []
    input.setCustomValidity = (message) => {
      messages.push(message)
      setCustomValidity(message)
    }
    await finishLoadingUtils()

    expect(messages).not.toContain("")
    expect(input.validationMessage).toMatch(/Invalid United States phone number/)
  })

  test("checks the latest value after the utils load when it was edited after submit", async () => {
    const finishLoadingUtils = holdUtilsLoading()

    const { container } = render(
      <form onSubmit={(event) => event.preventDefault()}>
        <PhoneNumberInput
            hiddenInputs
            id={testId}
            initialCountry="us"
            name="phone"
        />
      </form>
    )
    const input = screen.getByRole("textbox")

    fireEvent.change(input, { target: { value: "5555555555" } })
    fireEvent.submit(container.querySelector("form"))
    fireEvent.change(input, { target: { value: "555" } })
    await finishLoadingUtils()

    // The field stays invalid, so the next submit is blocked and shows the error
    expect(input.validationMessage).toMatch(/Invalid United States phone number/)
    act(() => { input.reportValidity() })
    expect(screen.getByText(/Invalid United States phone number/)).toBeInTheDocument()
  })

  test("does not block a hidden-input submit with an empty field", () => {
    holdUtilsLoading()
    const onSubmit = jest.fn((event) => event.preventDefault())

    const { container } = render(
      <form onSubmit={onSubmit}>
        <PhoneNumberInput
            hiddenInputs
            id={testId}
            initialCountry="us"
            name="phone"
        />
      </form>
    )
    fireEvent.submit(container.querySelector("form"))

    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  test("validate() settles when the kit unmounts while the utils load", async () => {
    holdUtilsLoading()
    const ref = React.createRef()

    const { unmount } = render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
          ref={ref}
          value="55"
      />
    )

    const result = ref.current.validate()
    unmount()

    await expect(result).resolves.toBe(true)
  })

  test("destroys intl-tel-input and its listeners on unmount", () => {
    const onChange = jest.fn()
    const { unmount } = render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
          onChange={onChange}
      />
    )
    const input = screen.getByRole("textbox")
    const iti = intlTelInput.mock.results[intlTelInput.mock.results.length - 1].value

    unmount()

    expect(iti.destroy).toHaveBeenCalled()
    expect(input.closest(".iti")).toBeNull()
    input.dispatchEvent(new Event("countrychange"))
    expect(onChange).not.toHaveBeenCalled()
  })

  test("sets up a single intl-tel-input instance under React StrictMode", () => {
    const { container } = render(
      <React.StrictMode>
        <PhoneNumberInput
            id={testId}
            initialCountry="us"
        />
      </React.StrictMode>
    )

    expect(container.querySelectorAll(".iti")).toHaveLength(1)
  })

  test("shows the numbers-only error without waiting for the utils", () => {
    holdUtilsLoading()

    render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
      />
    )
    const input = screen.getByRole("textbox")

    fireEvent.change(input, { target: { value: "55a" } })
    fireEvent.blur(input)

    expect(screen.getByText("Invalid United States phone number (enter numbers only)")).toBeInTheDocument()
  })

  test("runs the repeat country code check and unblocks submit if the utils fail to load", async () => {
    const finishLoadingUtils = holdUtilsLoading()

    render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
      />
    )
    const input = screen.getByRole("textbox")

    fireEvent.change(input, { target: { value: "1555" } })
    fireEvent.blur(input)

    await finishLoadingUtils.fail()

    await waitFor(() => {
      expect(screen.getByText("Invalid United States phone number (repeat country code)")).toBeInTheDocument()
    })

    fireEvent.change(input, { target: { value: "5555555555" } })
    fireEvent.blur(input)

    await waitFor(() => {
      expect(screen.queryByText(/Invalid United States phone number/)).toBeNull()
    })
    expect(input.validationMessage).toBe("")
  })

  test("does not validate after unmounting while the utils load", async () => {
    const finishLoadingUtils = holdUtilsLoading()
    const isValid = jest.fn()

    const { unmount } = render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
          isValid={isValid}
      />
    )
    const input = screen.getByRole("textbox")

    fireEvent.change(input, { target: { value: "55" } })
    fireEvent.blur(input)
    unmount()

    await finishLoadingUtils()

    expect(isValid).not.toHaveBeenCalled()
  })

  test("strictMode allows only digits while the utils load", async () => {
    const finishLoadingUtils = holdUtilsLoading()

    render(
      <PhoneNumberInput
          id={testId}
          initialCountry="us"
          strictMode
      />
    )
    const input = screen.getByRole("textbox")

    expect(fireEvent.keyDown(input, { key: "a" })).toBe(false)
    expect(fireEvent.keyDown(input, { key: "5" })).toBe(true)

    await finishLoadingUtils()

    expect(fireEvent.keyDown(input, { key: "a" })).toBe(false)
  })
})

describe("PbPhoneNumberInput enhanced element", () => {
  const defaultConfig = {
    countrySearch: false,
    dark: false,
    disabled: false,
    error: "",
    excludeCountries: [],
    formatAsYouType: false,
    hiddenInputs: false,
    initialCountry: "us",
    name: "phone",
    onlyCountries: [],
    preferredCountries: [],
    required: false,
    showPlaceholder: false,
    strictMode: false,
  }

  const lastIti = () => intlTelInput.mock.results[intlTelInput.mock.results.length - 1].value

  const mountKit = (config = {}, inputAttrs = "") => {
    const mergedConfig = { ...defaultConfig, ...config }
    document.body.innerHTML = `
      <div class="pb_phone_number_input"
           data-pb-phone-number-input="true"
           data-pb-phone-number-input-config='${JSON.stringify(mergedConfig)}'>
        <div class="pb_text_input_kit mb_sm">
          <div class="text_input_wrapper" data-pb-validation-container="true">
            <input class="text_input" type="tel" id="phone" name="${mergedConfig.name}" ${inputAttrs} />
          </div>
        </div>
      </div>
    `
    const element = document.querySelector("[data-pb-phone-number-input]")
    const kit = new PbPhoneNumberInput(element)
    kit.connect()
    return {
      element,
      input: element.querySelector("input[type='tel']"),
      kit,
      textInputKit: element.querySelector(".pb_text_input_kit"),
    }
  }

  beforeEach(() => {
    intlTelInput.mockClear()
  })

  afterEach(() => {
    document.body.innerHTML = ""
  })

  test("initializes intl-tel-input with kit options", () => {
    const { input } = mountKit({
      countrySearch: true,
      formatAsYouType: true,
      initialCountry: "br",
      onlyCountries: ["br", "us"],
      preferredCountries: ["br"],
      strictMode: true,
    })

    expect(intlTelInput).toHaveBeenCalledWith(input, expect.objectContaining({
      allowDropdown: true,
      autoPlaceholder: "off",
      countrySearch: true,
      excludeCountries: [],
      formatAsYouType: true,
      initialCountry: "br",
      onlyCountries: ["br", "us"],
      countryOrder: ["br"],
      separateDialCode: true,
      strictMode: true,
    }))
  })

  test("passes hiddenInput names when hiddenInputs is true", () => {
    mountKit({ hiddenInputs: true, name: "mobile" })

    const options = intlTelInput.mock.calls[0][1]
    expect(options.hiddenInput()).toEqual({
      country: "mobile_country_code",
      phone: "mobile_full",
    })
  })

  test("does not pass hiddenInput when hiddenInputs is false", () => {
    mountKit({ hiddenInputs: false })

    const options = intlTelInput.mock.calls[0][1]
    expect(options.hiddenInput).toBeNull()
  })

  test("shows formatted error on blur when the number is too short", () => {
    const { element, input } = mountKit()
    lastIti().getValidationError.mockReturnValue(2)

    input.value = "12"
    input.dispatchEvent(new Event("blur"))

    expect(element.querySelector(".pb_body_kit_negative").textContent).toBe(
      "Invalid United States phone number (too short)"
    )
    expect(element.querySelector(".pb_text_input_kit")).toHaveClass("error")
  })

  test("sets aria-invalid and aria-describedby when a validation error is shown", () => {
    const { element, input } = mountKit()
    lastIti().getValidationError.mockReturnValue(2)

    input.value = "12"
    input.dispatchEvent(new Event("blur"))

    const errorEl = element.querySelector(".pb_body_kit_negative")
    expect(errorEl).toHaveAttribute("id", "phone-error")
    expect(input).toHaveAttribute("aria-invalid", "true")
    expect(input).toHaveAttribute("aria-describedby", "phone-error")
  })

  test("clears aria-invalid and aria-describedby when the error is removed", () => {
    const { element, input } = mountKit()
    lastIti().getValidationError.mockReturnValue(2)

    input.value = "12"
    input.dispatchEvent(new Event("blur"))
    expect(input).toHaveAttribute("aria-invalid", "true")

    lastIti().getValidationError.mockReturnValue(0)
    input.value = "5555555555"
    input.dispatchEvent(new Event("blur"))

    expect(element.querySelector(".pb_body_kit_negative")).toBeNull()
    expect(input).toHaveAttribute("aria-invalid", "false")
    expect(input).not.toHaveAttribute("aria-describedby")
  })

  test("sets data-pb-phone-validation-error when required field is invalid", () => {
    const { element, input } = mountKit({ required: true }, "required")
    lastIti().getValidationError.mockReturnValue(2)

    input.value = "12"
    input.dispatchEvent(new Event("blur"))

    expect(element).toHaveAttribute("data-pb-phone-validation-error", "true")
    expect(input.validationMessage).toBe("Invalid United States phone number (too short)")
  })

  test("clears error when Default assigns an empty data-default-value", () => {
    const { element, input } = mountKit({ required: false })
    input.setAttribute("data-default-value", "")
    lastIti().getValidationError.mockReturnValue(2)

    input.value = "12"
    input.dispatchEvent(new Event("blur"))
    expect(element.querySelector(".pb_body_kit_negative")).toBeTruthy()
    expect(input.validity.customError).toBe(true)

    input.value = input.getAttribute("data-default-value")

    expect(element.querySelector(".pb_body_kit_negative")).toBeNull()
    expect(element.querySelector(".pb_text_input_kit")).not.toHaveClass("error")
    expect(input.validity.customError).toBe(false)
  })

  test("clears error when Default sets the value empty without an input event", async () => {
    const { element, input } = mountKit({ required: false })
    lastIti().getValidationError.mockReturnValue(2)

    input.value = "12"
    input.dispatchEvent(new Event("blur"))
    expect(element.querySelector(".pb_body_kit_negative")).toBeTruthy()
    expect(input.validity.customError).toBe(true)

    input.value = ""
    await Promise.resolve()

    expect(element.querySelector(".pb_body_kit_negative")).toBeNull()
    expect(element.querySelector(".pb_text_input_kit")).not.toHaveClass("error")
    expect(input.validity.customError).toBe(false)
  })

  test("syncs intl-tel-input for a non-empty programmatic set after typing", async () => {
    const { input } = mountKit()
    const iti = lastIti()
    jest.spyOn(iti, "setNumber")

    input.value = "12"
    input.dispatchEvent(new Event("input", { bubbles: true }))
    await Promise.resolve()

    iti.setNumber.mockClear()
    input.value = "(555) 555-5555"

    expect(iti.setNumber).toHaveBeenCalledWith("(555) 555-5555")
  })

  test("clears stale error UI when the value is reset to empty", () => {
    const { element, input } = mountKit({ required: true }, "required")
    lastIti().getValidationError.mockReturnValue(2)

    input.value = "12"
    input.dispatchEvent(new Event("blur"))
    expect(element.querySelector(".pb_body_kit_negative")).toBeTruthy()
    expect(input.validationMessage).toBe("Invalid United States phone number (too short)")

    input.value = ""
    input.dispatchEvent(new Event("input"))

    expect(element.querySelector(".pb_body_kit_negative")).toBeNull()
    expect(element.querySelector(".pb_text_input_kit")).not.toHaveClass("error")
    expect(input.validity.customError).toBe(false)
  })

  test("shows missing phone number on submit after the value was cleared", () => {
    const { element, input } = mountKit({ required: true, name: "phone" }, "required")
    lastIti().getValidationError.mockReturnValue(2)

    input.value = "12"
    input.dispatchEvent(new Event("blur"))

    input.value = ""
    input.removeAttribute("name")
    input.dispatchEvent(new Event("input"))

    input.dispatchEvent(new Event("invalid", { bubbles: true }))

    expect(element.querySelector(".pb_body_kit_negative").textContent).toBe("Missing phone number")
    expect(element.querySelector(".pb_text_input_kit")).toHaveClass("error")
  })

  test("uses validationMessage for the required empty-field error", () => {
    const { element, input } = mountKit(
      { required: true, name: "phone", validationMessage: "Phone number is required" },
      "required"
    )

    input.dispatchEvent(new Event("invalid", { bubbles: true }))

    expect(element.querySelector(".pb_body_kit_negative").textContent).toBe("Phone number is required")
    expect(element.querySelector(".pb_text_input_kit")).toHaveClass("error")
  })

  test("hides example placeholder on focus and restores it on blur when empty", () => {
    const { input } = mountKit({ showPlaceholder: true })

    expect((input.getAttribute("placeholder") || "").length).toBeGreaterThan(0)
    const whenIdle = input.getAttribute("placeholder")

    input.dispatchEvent(new Event("focus"))
    expect(input.getAttribute("placeholder")).toBe("")

    input.dispatchEvent(new Event("blur"))
    expect(input.getAttribute("placeholder")).toBe(whenIdle)
  })

  test("toggles dropdown_open on the text input kit", () => {
    const { input, textInputKit } = mountKit()

    input.dispatchEvent(new Event("open:countrydropdown"))
    expect(textInputKit).toHaveClass("dropdown_open")

    input.dispatchEvent(new Event("close:countrydropdown"))
    expect(textInputKit).not.toHaveClass("dropdown_open")
  })

  test("writes data-phone-number on the input", () => {
    const { input } = mountKit()

    input.value = "5555555555"
    input.dispatchEvent(new Event("input"))

    expect(JSON.parse(input.getAttribute("data-phone-number")).number.replace(/\D/g, "")).toBe("5555555555")
  })

  test("unformats data-phone-number when formatAsYouType is true", () => {
    const { input } = mountKit({ formatAsYouType: true })

    input.value = "555-555-5555"
    input.dispatchEvent(new Event("input"))

    expect(JSON.parse(input.getAttribute("data-phone-number")).number).toBe("5555555555")
  })

  describe("before the phone number utils load", () => {
    afterEach(restoreLoadedUtils)

    test("defers blur validation until the utils load", async () => {
      const finishLoadingUtils = holdUtilsLoading()
      const { element, input } = mountKit({ required: true }, "required")

      input.value = "55"
      input.dispatchEvent(new Event("input"))
      input.dispatchEvent(new Event("blur"))

      expect(element.querySelector(".pb_body_kit_negative")).toBeNull()
      expect(element).not.toHaveAttribute("data-pb-phone-validation-error")
      // Native submit is blocked until the number has been checked
      expect(input.validationMessage).toBe(UTILS_PENDING_MESSAGE)

      await finishLoadingUtils()

      await waitFor(() => {
        expect(element.querySelector(".pb_body_kit_negative").textContent).toBe(
          "Invalid United States phone number (too short)"
        )
      })
      expect(element).toHaveAttribute("data-pb-phone-validation-error", "true")
      expect(input.validationMessage).toBe("Invalid United States phone number (too short)")
    })

    test("unblocks native submit when a valid number is checked", async () => {
      const finishLoadingUtils = holdUtilsLoading()
      const { input } = mountKit()

      input.value = "5555555555"
      input.dispatchEvent(new Event("input"))
      input.dispatchEvent(new Event("blur"))
      expect(input.validationMessage).toBe(UTILS_PENDING_MESSAGE)

      await finishLoadingUtils()

      await waitFor(() => {
        expect(input.validationMessage).toBe("")
      })
    })

    test("shows the numbers-only error without waiting for the utils", () => {
      holdUtilsLoading()
      const { element, input } = mountKit()

      input.value = "55a"
      input.dispatchEvent(new Event("input"))
      input.dispatchEvent(new Event("blur"))

      expect(element.querySelector(".pb_body_kit_negative").textContent).toBe(
        "Invalid United States phone number (enter numbers only)"
      )
    })

    test("runs the repeat country code check and unblocks submit if the utils fail to load", async () => {
      const finishLoadingUtils = holdUtilsLoading()
      const { element, input } = mountKit()

      input.value = "1555"
      input.dispatchEvent(new Event("input"))
      input.dispatchEvent(new Event("blur"))

      await finishLoadingUtils.fail()

      await waitFor(() => {
        expect(element.querySelector(".pb_body_kit_negative").textContent).toBe(
          "Invalid United States phone number (repeat country code)"
        )
      })

      input.value = "5555555555"
      input.dispatchEvent(new Event("input"))
      input.dispatchEvent(new Event("blur"))

      await waitFor(() => {
        expect(element.querySelector(".pb_body_kit_negative")).toBeNull()
      })
      expect(input.validationMessage).toBe("")
    })

    test("re-runs every check on the latest value if the utils fail to load", async () => {
      const finishLoadingUtils = holdUtilsLoading()
      const { element, input } = mountKit()

      input.value = "55"
      input.dispatchEvent(new Event("input"))
      input.dispatchEvent(new Event("blur"))

      input.value = "55a"
      input.dispatchEvent(new Event("input"))
      input.dispatchEvent(new Event("blur"))

      await finishLoadingUtils.fail()

      expect(element.querySelector(".pb_body_kit_negative").textContent).toBe(
        "Invalid United States phone number (enter numbers only)"
      )
      expect(input.validationMessage).toBe("Invalid United States phone number (enter numbers only)")
    })

    test("shows the required error if the user cleared the field before the utils fail to load", async () => {
      const finishLoadingUtils = holdUtilsLoading()
      const { element, input } = mountKit({ required: true }, "required")

      input.value = "55"
      input.dispatchEvent(new Event("input"))
      input.dispatchEvent(new Event("blur"))

      // Like a user deleting the text: bypass the kit's programmatic value setter
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "")
      input.dispatchEvent(new Event("input"))

      await finishLoadingUtils.fail()

      expect(element.querySelector(".pb_body_kit_negative").textContent).toBe("Missing phone number")
    })

    test("keeps a server error for its value if the utils fail to load", async () => {
      const finishLoadingUtils = holdUtilsLoading()
      const { input } = mountKit({ error: "Already taken" }, 'value="5555555555"')

      input.dispatchEvent(new Event("blur"))
      await finishLoadingUtils.fail()

      await waitFor(() => {
        expect(input.validationMessage).toBe("Already taken")
      })

      input.value = "5555555556"
      input.dispatchEvent(new Event("input"))
      input.dispatchEvent(new Event("blur"))

      await waitFor(() => {
        expect(input.validationMessage).toBe("")
      })
    })

    test("settles validation on inputs created after a failed load", async () => {
      const finishLoadingUtils = holdUtilsLoading()
      mountKit()
      await finishLoadingUtils.fail()

      // A later input, e.g. in a modal or after a Turbo navigation, retries the load
      expect(intlTelInput.startedLoadingUtilsScript).toBe(false)
      const { input } = mountKit()

      input.value = "5555555555"
      input.dispatchEvent(new Event("input"))
      input.dispatchEvent(new Event("blur"))

      // The retry fails too here; the input must not stay blocked
      await waitFor(() => {
        expect(input.validationMessage).toBe("")
      })
    })

    test("settles validation after intl-tel-input's own retry also fails", async () => {
      const finishLoadingUtils = holdUtilsLoading()
      mountKit()
      await finishLoadingUtils.fail()

      // intl-tel-input retries at window "load" with the loader passed in loadUtilsOnInit
      expect(intlTelInput.mock.calls[0][1].loadUtilsOnInit).toBe(loadUtilsModule)
      intlTelInput.loadUtils.mockRestore()
      const retry = intlTelInput.loadUtils(trackUtilsLoad(() => Promise.reject(new Error("offline"))))
      await act(async () => { await retry.catch(() => undefined) })

      expect(intlTelInput.startedLoadingUtilsScript).toBe(false)
    })

    const mountInForm = (config) => {
      document.body.innerHTML = ""
      const form = document.createElement("form")
      document.body.appendChild(form)
      form.innerHTML = `
        <div class="pb_phone_number_input"
             data-pb-phone-number-input="true"
             data-pb-phone-number-input-config='${JSON.stringify({ ...defaultConfig, hiddenInputs: true, name: "phone", ...config })}'>
          <div class="pb_text_input_kit">
            <div class="text_input_wrapper" data-pb-validation-container="true">
              <input class="text_input" type="tel" id="phone" name="phone" />
            </div>
          </div>
        </div>
      `
      const kit = new PbPhoneNumberInput(form.querySelector("[data-pb-phone-number-input]"))
      kit.connect()
      const submit = () => form.dispatchEvent(new Event("submit", { cancelable: true }))
      return { form, input: form.querySelector("input[type='tel']"), submit }
    }

    test("blocks a hidden-input submit until the number can be formatted", async () => {
      const finishLoadingUtils = holdUtilsLoading()
      const { form, input, submit } = mountInForm({ initialCountry: "gb" })

      input.value = "020 7946 0018"

      expect(submit()).toBe(false)
      expect(input.validationMessage).toBe(UTILS_PENDING_MESSAGE)

      await finishLoadingUtils()

      expect(submit()).toBe(true)
      expect(form.querySelector("input[name='phone_full']").value).toBe("+442079460018")
      expect(form.querySelector("input[name='phone_country_code']").value).toBe("gb")
    })

    test("checks the latest value after the utils load when it was edited after submit", async () => {
      const finishLoadingUtils = holdUtilsLoading()
      const { input, submit } = mountInForm()
      const type = (value) => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value)
        input.dispatchEvent(new Event("input", { bubbles: true }))
      }

      type("5555555555")
      submit()
      type("555")
      await finishLoadingUtils()

      expect(input.validationMessage).toMatch(/Invalid United States phone number/)
    })

    test("retries a failed load when a hidden-input submit is blocked", async () => {
      const finishLoadingUtils = holdUtilsLoading()
      const { input, submit } = mountInForm()
      await finishLoadingUtils.fail()
      const attempts = intlTelInput.loadUtils.mock.calls.length

      input.value = "(555) 555-5555"

      expect(submit()).toBe(false)
      expect(intlTelInput.loadUtils.mock.calls.length).toBe(attempts + 1)
    })

    test("does not block a hidden-input submit with an empty field", () => {
      holdUtilsLoading()
      const { submit } = mountInForm()

      expect(submit()).toBe(true)
    })

    test("a programmatic reset cancels a validation waiting for the utils", async () => {
      const finishLoadingUtils = holdUtilsLoading()
      const { element, input } = mountKit({ required: true }, "required")

      input.value = "55"
      input.dispatchEvent(new Event("input"))
      input.dispatchEvent(new Event("blur"))

      input.value = ""

      await finishLoadingUtils()

      expect(element.querySelector(".pb_body_kit_negative")).toBeNull()
      expect(element).not.toHaveAttribute("data-pb-phone-validation-error")
      expect(input.validity.customError).toBe(false)
    })

    test("does not validate after disconnecting while the utils load", async () => {
      const finishLoadingUtils = holdUtilsLoading()
      const { element, input, kit } = mountKit({ required: true }, "required")

      input.value = "55"
      input.dispatchEvent(new Event("input"))
      input.dispatchEvent(new Event("blur"))
      kit.disconnect()

      await finishLoadingUtils()

      expect(element.querySelector(".pb_body_kit_negative")).toBeNull()
      expect(element).not.toHaveAttribute("data-pb-phone-validation-error")
    })

    test("formats a value entered before the utils load without clearing a server error", async () => {
      const finishLoadingUtils = holdUtilsLoading()
      const { input } = mountKit({ error: "Already taken" }, 'value="5555555555"')

      expect(input.validationMessage).toBe("Already taken")

      await finishLoadingUtils()

      await waitFor(() => {
        expect(input.value).toBe("555-555-5555")
      })
      expect(input.validationMessage).toBe("Already taken")
      expect(JSON.parse(input.getAttribute("data-phone-number")).number).toBe("555-555-5555")
    })

    test("shows the example placeholder once the utils load", async () => {
      const finishLoadingUtils = holdUtilsLoading()
      const { input } = mountKit({ showPlaceholder: true })

      expect(input.getAttribute("placeholder") || "").toBe("")

      await finishLoadingUtils()

      await waitFor(() => {
        expect((input.getAttribute("placeholder") || "").length).toBeGreaterThan(0)
      })
    })

    test("strictMode allows only digits while the utils load", () => {
      holdUtilsLoading()
      const { input } = mountKit({ strictMode: true })

      const keydown = (key) => input.dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }))

      expect(keydown("a")).toBe(false)
      expect(keydown("5")).toBe(true)
    })

    test("removes the strictMode guard on disconnect", () => {
      holdUtilsLoading()
      const { input, kit } = mountKit({ strictMode: true })
      kit.disconnect()

      const event = new KeyboardEvent("keydown", { key: "a", cancelable: true })
      input.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    })
  })

  test("destroys intl-tel-input on disconnect", () => {
    const { kit } = mountKit()
    const iti = lastIti()
    kit.disconnect()
    expect(iti.destroy).toHaveBeenCalled()
  })
})
